/**
 * Build dist/tokens/vars.css, the file behind the package's `./tokens` export.
 *
 * Inlines the @imports in src/css/tokens.css with the same PostCSS plugins
 * the main CSS build uses. Runs after `vite build`, which empties dist/.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import autoprefixer from 'autoprefixer';
import postcss from 'postcss';
import postcssImport from 'postcss-import';

const root = resolve(import.meta.dirname, '..');
const from = resolve(root, 'src/css/tokens.css');
const to = resolve(root, 'dist/tokens/vars.css');

const result = await postcss([postcssImport(), autoprefixer()]).process(
	await readFile(from, 'utf8'),
	{ from, to }
);

if (result.css.includes('@import')) {
	throw new Error(`${to} still contains an @import`);
}

await mkdir(dirname(to), { recursive: true });
await writeFile(to, result.css);
console.log(`Wrote ${to} (${result.css.length} bytes)`);
