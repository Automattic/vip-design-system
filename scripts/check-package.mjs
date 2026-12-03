/**
 * Check that the built package contains everything package.json promises.
 *
 * Run after `npm run build`. Fails if any file named by `main`, `module`,
 * `types` or `exports`:
 *
 *   - is missing or empty,
 *   - would not be published (checked against `npm pack --dry-run`),
 *   - is CSS that still contains an @import (it would point at a source file
 *     consumers do not have), or
 *   - is JavaScript or a type declaration whose relative imports lead to a
 *     file that would not be published.
 *
 * Both failures this guards against have happened: `./tokens` promised
 * dist/tokens/vars.css for months before anything built it, and the build
 * deleted dist/sprite.svg after making it.
 */
import { execFileSync } from 'node:child_process';
import { readFile, stat } from 'node:fs/promises';
import { dirname, join, normalize, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));

/** Every string in an exports value, whatever its nesting of conditions. */
function exportTargets(value) {
	if (typeof value === 'string') return [value];
	if (value && typeof value === 'object') return Object.values(value).flatMap(exportTargets);
	return [];
}

const promised = new Map(); // path relative to root → where package.json promises it
function promise(target, field) {
	const path = normalize(target);
	if (!promised.has(path)) promised.set(path, field);
}
for (const field of ['main', 'module', 'types']) {
	if (pkg[field]) promise(pkg[field], `"${field}"`);
}
for (const [subpath, value] of Object.entries(pkg.exports ?? {})) {
	for (const target of exportTargets(value)) promise(target, `exports["${subpath}"]`);
}

const packOutput = execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], {
	cwd: root,
	encoding: 'utf8',
	stdio: ['ignore', 'pipe', 'ignore'],
});
const packed = new Set(JSON.parse(packOutput)[0].files.map((file) => normalize(file.path)));

const failures = [];

/** Relative import specifiers in a JS or .d.ts file. */
function relativeImports(source) {
	const pattern =
		/(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|^\s*import\s+)['"](\.{1,2}\/[^'"]+)['"]/gm;
	return [...source.matchAll(pattern)].map((match) => match[1]);
}

/** The packed file a relative specifier resolves to, or null. */
function resolvePacked(fromFile, specifier) {
	const base = normalize(join(dirname(fromFile), specifier));
	const candidates = fromFile.endsWith('.d.ts')
		? [base, `${base}.d.ts`, join(base, 'index.d.ts')]
		: [base, `${base}.js`, `${base}.cjs`, join(base, 'index.js')];
	return candidates.find((candidate) => packed.has(candidate)) ?? null;
}

const followed = new Set();
async function checkImports(file, origin) {
	if (followed.has(file)) return;
	followed.add(file);
	const source = await readFile(join(root, file), 'utf8');
	for (const specifier of relativeImports(source)) {
		const target = resolvePacked(file, specifier);
		if (!target) {
			failures.push(`${file} imports "${specifier}", which is not in the package (via ${origin})`);
		} else if (/\.(?:js|cjs|d\.ts)$/.test(target)) {
			await checkImports(target, origin);
		}
	}
}

for (const [file, field] of promised) {
	let size;
	try {
		size = (await stat(join(root, file))).size;
	} catch {
		failures.push(`${file} is missing (promised by ${field})`);
		continue;
	}
	if (size === 0) failures.push(`${file} is empty (promised by ${field})`);
	if (!packed.has(file)) failures.push(`${file} would not be published (promised by ${field})`);

	if (file.endsWith('.css')) {
		const css = await readFile(join(root, file), 'utf8');
		if (/@import\b/.test(css)) {
			failures.push(`${file} still contains an @import (promised by ${field})`);
		}
	}
	if (/\.(?:js|cjs|d\.ts)$/.test(file)) await checkImports(file, field);
}

if (failures.length) {
	console.error(`Package check failed:\n${failures.map((line) => `  - ${line}`).join('\n')}`);
	console.error('\nRun `npm run build`, then check again.');
	process.exit(1);
}

console.log(
	`Package check passed: ${promised.size} promised files, ${followed.size} followed for imports, ${packed.size} files packed.`
);
console.log([...promised.keys()].map((file) => `  ${file}`).join('\n'));
