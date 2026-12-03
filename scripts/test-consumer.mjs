/**
 * Install the packed package into the test app in test/consumer/, the way a
 * product would, then type-check and build the app.
 *
 *   npm run test:consumer          pack, install, type-check, build
 *   npm run test:consumer -- --serve   the same, then serve the app to look at
 *
 * Run after `npm run build`. The package is packed with `npm pack` and its
 * tarball unpacked into test/consumer/node_modules, so the app sees exactly
 * the files that would be published, and resolves every import through the
 * package's `exports`. React, Vite and TypeScript come from the repository's
 * own node_modules, so this needs no network and adds no dependencies.
 *
 * What it catches: a missing or wrong export, type declarations that don't
 * match the components, CSS or sprite files a bundler can't resolve, and any
 * build error a product would hit. What it doesn't check yet: how the
 * components look. That's the headless browser runner's job.
 */
import { execFileSync, spawn } from 'node:child_process';
import { mkdtemp, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const app = join(root, 'test/consumer');
const serve = process.argv.includes('--serve');

const run = (command, args, options = {}) =>
	execFileSync(command, args, { cwd: root, stdio: 'inherit', ...options });

const step = (message) => console.log(`\n▸ ${message}`);

step('Packing the package');
const packDir = await mkdtemp(join(tmpdir(), 'vip-design-system-pack-'));
const packOutput = execFileSync(
	'npm',
	['pack', '--json', '--ignore-scripts', '--pack-destination', packDir],
	{ cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }
);
const tarball = join(packDir, JSON.parse(packOutput)[0].filename);

step('Installing it into test/consumer');
const installed = join(app, 'node_modules/@automattic/vip-design-system');
await rm(installed, { recursive: true, force: true });
await mkdir(installed, { recursive: true });
run('tar', ['-xzf', tarball, '-C', installed, '--strip-components=1']);
await rm(packDir, { recursive: true, force: true });

step('Type-checking the app against the packed types');
run('npx', ['tsc', '-p', join(app, 'tsconfig.json')]);

step('Building the app');
run('npx', ['vite', 'build', '--config', join(app, 'vite.config.ts'), '--logLevel', 'warn']);

console.log('\nConsumer test passed.');

if (serve) {
	step('Serving the app (Ctrl-C to stop)');
	spawn('npx', ['vite', '--config', join(app, 'vite.config.ts')], {
		cwd: root,
		stdio: 'inherit',
	});
}
