/**
 * Run the browser tests in headless Chromium.
 *
 *   npm run test:browser              run everything
 *   npm run test:browser -- --update  re-record the test app's style baseline
 *
 * Run after `npm run test:consumer`, which builds the test app this opens.
 *
 * 1. The hand-written browser tests, test/badge.html and
 *    test/css-configuration.html. They test the source CSS and publish their
 *    results on `window`; this reads them.
 * 2. The test app, built from the packed package, in light and dark mode:
 *    - unresolved custom properties: every `var(--x)` with no fallback, in
 *      every rule that matches a rendered element, must resolve on that
 *      element. An unresolved one silently deletes the whole declaration;
 *    - an accessibility scan with axe-core;
 *    - computed styles compared with test/consumer/baseline.json, so any
 *      change to how a component renders shows up. After an intended change,
 *      re-record with --update and review the baseline diff.
 */
import { spawn } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(import.meta.dirname, '..');
const update = process.argv.includes('--update');
const baselinePath = join(root, 'test/consumer/baseline.json');
const port = 8431;
const origin = `http://localhost:${port}`;

const failures = [];
const fail = (where, message) => failures.push(`${where}: ${message}`);

// ─── Static server (the existing docs preview server) ────────────────────────

const server = spawn('node', [join(root, 'scripts/preview-server.mjs'), String(port)], {
	cwd: root,
	stdio: ['ignore', 'pipe', 'inherit'],
});
await new Promise((ready, failed) => {
	server.stdout.once('data', ready);
	server.once('exit', (code) => failed(new Error(`Preview server exited with code ${code}`)));
});

const browser = await chromium.launch();

try {
	// ─── 1. Hand-written browser tests ─────────────────────────────────────────

	for (const [page, global] of [
		['test/badge.html', 'badgeResults'],
		['test/css-configuration.html', 'cssConfigurationResults'],
	]) {
		const tab = await browser.newPage();
		await tab.goto(`${origin}/${page}`);
		const results = await tab
			.waitForFunction((name) => window[name], global, { timeout: 15000 })
			.then((handle) => handle.jsonValue());
		const failed = results.filter((result) => !result.passed);
		for (const result of failed) fail(page, `${result.name}: ${result.error}`);
		console.log(
			`${failed.length ? '✖' : '✔'} ${page}: ${results.length - failed.length}/${results.length} passed`
		);
		await tab.close();
	}

	// ─── 2. The test app ───────────────────────────────────────────────────────

	const axeSource = await readFile(
		createRequire(import.meta.url).resolve('axe-core/axe.min.js'),
		'utf8'
	);
	const baseline = update ? {} : JSON.parse(await readFile(baselinePath, 'utf8').catch(() => '{}'));
	const recorded = {};

	for (const scheme of ['light', 'dark']) {
		const context = await browser.newContext({
			colorScheme: scheme,
			viewport: { width: 1280, height: 800 },
			reducedMotion: 'reduce',
		});
		const tab = await context.newPage();
		const errors = [];
		tab.on('pageerror', (error) => errors.push(error.message));
		tab.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
		tab.on('requestfailed', (request) => errors.push(`request failed: ${request.url()}`));
		tab.on('response', (response) => {
			if (response.status() >= 400) errors.push(`${response.status()}: ${response.url()}`);
		});

		await tab.goto(`${origin}/test/consumer/dist/index.html`);
		await tab.waitForSelector('[data-fixture]');
		await tab.evaluate(() => document.fonts.ready);
		const where = `test app (${scheme})`;

		for (const error of errors) fail(where, error);

		// Unresolved custom properties
		const unresolved = await tab.evaluate(unresolvedCustomProperties);
		for (const item of unresolved)
			fail(
				where,
				`${item.fixture}: ${item.selector} uses ${item.property}, which is not defined there`
			);

		// Accessibility
		await tab.addScriptTag({ content: axeSource });
		const violations = await tab.evaluate(async () => {
			const result = await window.axe.run(document.querySelector('main'), {
				runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
			});
			return result.violations.map((violation) => ({
				id: violation.id,
				help: violation.help,
				targets: violation.nodes.map((node) => {
					const fixture = document.querySelector(node.target[0])?.closest('[data-fixture]');
					return `${fixture ? `${fixture.dataset.fixture} (${fixture.dataset.via})` : 'page'} ${node.target.join(' ')}`;
				}),
			}));
		});
		for (const violation of violations)
			for (const target of violation.targets)
				fail(where, `accessibility, ${violation.id} (${violation.help}): ${target}`);

		// Computed styles
		recorded[scheme] = await tab.evaluate(computedStyles);
		if (!update) {
			const expected = baseline[scheme];
			if (!expected) fail(where, 'no style baseline; run with --update to record one');
			else
				for (const [key, styles] of Object.entries(recorded[scheme])) {
					if (!expected[key]) {
						fail(where, `${key} is new; run with --update to record it`);
						continue;
					}
					for (const [property, value] of Object.entries(styles))
						if (expected[key][property] !== value)
							fail(where, `${key} ${property} is ${value}, baseline ${expected[key][property]}`);
				}
			for (const key of Object.keys(expected ?? {}))
				if (!recorded[scheme][key]) fail(where, `${key} is in the baseline but no longer renders`);
		}

		const count = failures.filter((line) => line.startsWith(where)).length;
		console.log(
			`${count ? '✖' : '✔'} ${where}: ${Object.keys(recorded[scheme]).length} elements checked`
		);
		await context.close();
	}

	if (update) {
		await writeFile(baselinePath, `${JSON.stringify(recorded, null, '\t')}\n`);
		console.log(`Recorded ${baselinePath}`);
	}
} finally {
	await browser.close();
	server.kill();
}

if (failures.length) {
	console.error(
		`\nBrowser tests failed (${failures.length}):\n${failures.map((line) => `  - ${line}`).join('\n')}`
	);
	process.exit(1);
}
console.log('\nBrowser tests passed.');

// ─── Functions that run inside the page ──────────────────────────────────────

/**
 * Every `var(--x)` without a fallback, in a rule that matches a rendered
 * fixture element, that has no value on that element.
 */
function unresolvedCustomProperties() {
	const elements = [...document.querySelectorAll('[data-fixture] *')];
	const found = new Map();

	const visit = (rules) => {
		for (const rule of rules) {
			if (rule.cssRules) visit(rule.cssRules);
			if (!(rule instanceof CSSStyleRule)) continue;

			const used = new Set();
			for (const property of rule.style) {
				const value = rule.style.getPropertyValue(property);
				for (const match of value.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)) used.add(match[1]);
			}
			if (!used.size) continue;

			// Match the element a pseudo-element belongs to.
			const selector = rule.selectorText.replace(
				/::?(before|after|placeholder|marker|selection|backdrop|-webkit-[\w-]+)\b(\([^)]*\))?/g,
				''
			);
			for (const element of elements) {
				let matches;
				try {
					matches = element.matches(selector || '*');
				} catch {
					break;
				}
				if (!matches) continue;
				const style = getComputedStyle(element);
				for (const property of used) {
					if (style.getPropertyValue(property).trim()) continue;
					const fixture = element.closest('[data-fixture]');
					const key = `${fixture.dataset.fixture} (${fixture.dataset.via})|${rule.selectorText}|${property}`;
					found.set(key, {
						fixture: `${fixture.dataset.fixture} (${fixture.dataset.via})`,
						selector: rule.selectorText,
						property,
					});
				}
			}
		}
	};
	for (const sheet of document.styleSheets) visit(sheet.cssRules);
	return [...found.values()];
}

/** A stable record of how every fixture element renders. */
function computedStyles() {
	const properties = [
		'display',
		'color',
		'background-color',
		'border-top-color',
		'border-top-width',
		'border-top-style',
		'border-top-left-radius',
		'padding-top',
		'padding-inline-start',
		'margin-top',
		'gap',
		'font-family',
		'font-size',
		'font-weight',
		'line-height',
		'letter-spacing',
		'inline-size',
		'block-size',
		'box-shadow',
		'outline-style',
	];
	const record = {};
	for (const fixture of document.querySelectorAll('[data-fixture]')) {
		const prefix = `${fixture.dataset.fixture} (${fixture.dataset.via})`;
		const walk = (element, path) => {
			const style = getComputedStyle(element);
			record[`${prefix} ${path}`] = Object.fromEntries(
				properties.map((property) => [property, style.getPropertyValue(property)])
			);
			[...element.children].forEach((child, index) =>
				walk(child, `${path} > ${child.localName}:${index + 1}`)
			);
		};
		[...fixture.children].forEach((child, index) => walk(child, `${child.localName}:${index + 1}`));
	}
	return record;
}
