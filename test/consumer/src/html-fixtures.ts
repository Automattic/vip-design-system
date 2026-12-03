/**
 * Plain-HTML usage of every component, composition and utility that has a
 * Storybook story, written the way a product would write it: classes and
 * data attributes only, no React wrapper.
 *
 * The markup is what each component's first story rendered on 2026-12-03,
 * minus Storybook's own demo containers. The component list is hand-written
 * until the status data file exists; then it should come from that file, so
 * new components are covered automatically (see docs/PROJECT-DIRECTION.md).
 *
 * Not covered yet, because no story documents their markup: tag, sticker,
 * toolbar, console, slider, option-row and radio-box.
 */

export type HtmlFixture = { name: string; kind: 'block' | 'composition' | 'utility'; html: string };

const frameImage =
	"data:image/svg+xml,%3csvg%20xmlns='http://www.w3.org/2000/svg'%20width='800'%20height='450'%20viewBox='0%200%20800%20450'%3e%3crect%20width='800'%20height='450'%20fill='%23e7c68d'/%3e%3ccircle%20cx='600'%20cy='145'%20r='70'%20fill='%23fff4d5'/%3e%3cpath%20d='M0%20360%20220%2080%20510%20450H0Z'%20fill='%23477482'/%3e%3c/svg%3e";

const items = (count: number) =>
	['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth']
		.slice(0, count)
		.map((label) => `<div class="box" data-box-padding="4">${label} item</div>`)
		.join('');

export function htmlFixtures(sprite: string): HtmlFixture[] {
	const icon = (name: string, extraClass = '') =>
		`<svg class="${extraClass ? `${extraClass} ` : ''}icon" aria-hidden="true"><use href="${sprite}#${name}"></use></svg>`;

	return [
		// Blocks
		{
			name: 'Badge',
			kind: 'block',
			html: `<span class="badge type-support-label-xs">Primary</span>`,
		},
		{
			name: 'Banner',
			kind: 'block',
			html: `<div class="banner" data-banner-variant="error" role="status">${icon('bx-error-circle', 'banner__icon')}<div class="banner__text"><p class="banner__heading type-heading-4">There is a site-wide error you should know about</p><p class="type-body-default">This is a message. Lorem ipsum dolor sit amet consectetur.</p></div><div class="banner__actions"><button class="button" data-variant="ghost" data-size="compact" type="button">Action</button><button class="button" data-variant="ghost" data-size="compact" type="button">Action</button></div></div>`,
		},
		{
			name: 'Button',
			kind: 'block',
			html: `<button class="button type-support-label-default">Default Button</button>`,
		},
		{
			name: 'Checkbox',
			kind: 'block',
			html: `<label class="cluster" style="--cluster-gap: var(--space-close);"><input type="checkbox" class="checkbox"><span class="type-support-label-default">Remember me</span></label>`,
		},
		{
			name: 'Input',
			kind: 'block',
			html: `<div class="input" style="max-width: 360px;"><label class="input__label type-support-label-default" for="email">Email address</label><input id="email" class="input__field type-body-default" type="text" placeholder="Type your input here …" aria-describedby="email-helper" value=""><p id="email-helper" class="input__helper type-support-helper-text">${icon('bx-info-circle')}Helper text</p></div>`,
		},
		{
			name: 'Notice',
			kind: 'block',
			html: `<div class="notice" data-notice-variant="error" role="status">${icon('bx-error-circle', 'notice__icon')}<div class="notice__text"><p class="notice__heading type-heading-4">There are errors in your form</p><div class="notice__body"><p class="type-body-default">This is a message. Lorem ipsum dolor sit amet consectetur.</p><ul class="notice__list type-body-default"><li><a class="notice__link" href="#name">Please enter your name</a></li><li><a class="notice__link" href="#email">Please enter your email address</a></li></ul></div></div></div>`,
		},
		{
			name: 'Notice Inline',
			kind: 'block',
			html: `<div class="notice-inline" data-notice-inline-variant="error" role="status">${icon('bx-error-circle', 'notice-inline__icon')}<div class="notice-inline__text"><p class="notice-inline__heading type-heading-4">There are errors in your form</p><div class="notice-inline__body"><p class="type-body-default">This is a message. Lorem ipsum dolor sit amet consectetur.</p><ul class="notice-inline__list type-body-default"><li><a class="notice-inline__link" href="#name">Please enter your name</a></li><li><a class="notice-inline__link" href="#email">Please enter your email address</a></li></ul></div></div></div>`,
		},
		{
			name: 'Radio',
			kind: 'block',
			html: `<label class="cluster" style="--cluster-gap: var(--space-close);"><input type="radio" class="radio" name="single"><span class="type-support-label-default">Monthly</span></label>`,
		},
		{
			name: 'Snackbar',
			kind: 'block',
			html: `<div class="snackbar" data-snackbar-variant="error" role="status" style="max-width: 398px;">${icon('bx-error-circle', 'snackbar__icon')}<div class="snackbar__text"><p class="snackbar__heading type-heading-5">Something went wrong</p><p class="type-body-small">Error message.</p></div><div class="snackbar__actions"><button class="snackbar__action type-support-label-small" type="button">Resolve</button><button class="snackbar__dismiss" type="button" aria-label="Dismiss">${icon('bx-x')}</button></div></div>`,
		},
		{
			name: 'Toggle',
			kind: 'block',
			html: `<label class="toggle"><input type="checkbox" class="toggle__input"><span class="toggle__track"></span><span class="type-support-label-default">Email notifications</span></label>`,
		},

		// Compositions
		{
			name: 'Box',
			kind: 'composition',
			html: `<div class="box"><p>A surface for related content.</p></div>`,
		},
		{ name: 'Cluster', kind: 'composition', html: `<div class="cluster">${items(3)}</div>` },
		{
			name: 'Cover',
			kind: 'composition',
			html: `<div class="cover" data-cover-min-height="20rem"><header>Deployment overview</header><div class="flow" data-flow-space="4"><h2 class="type-heading-3">Ready to publish</h2><p>The main content stays centered.</p></div><footer>Updated just now</footer></div>`,
		},
		{
			name: 'Frame',
			kind: 'composition',
			html: `<div class="frame"><img src="${frameImage}" alt="Illustration of a mountain landscape at sunset"></div>`,
		},
		{
			name: 'Grid',
			kind: 'composition',
			html: `<div class="grid" data-grid-min-item-size="8rem">${items(3)}</div>`,
		},
		{
			name: 'Reel',
			kind: 'composition',
			html: `<div class="reel" tabindex="0" role="region" aria-label="Scrollable items" data-reel-item-inline-size="12rem">${items(6)}</div>`,
		},
		{
			name: 'Repel',
			kind: 'composition',
			html: `<div class="repel"><strong>Deployment</strong><span class="badge type-support-label-xs" data-badge-variant="success">Published</span></div>`,
		},
		{
			name: 'Sidebar',
			kind: 'composition',
			html: `<div class="sidebar" data-sidebar-width="12rem"><aside class="box" data-box-padding="4">Sidebar</aside><article class="box flow" data-box-padding="4" data-flow-space="4"><h2 class="type-heading-3">Main content</h2><p>Content grows to fill the remaining space and wraps when it becomes too narrow.</p></article></div>`,
		},
		{ name: 'Stack', kind: 'composition', html: `<div class="stack">${items(3)}</div>` },
		{ name: 'Switcher', kind: 'composition', html: `<div class="switcher">${items(3)}</div>` },
		{
			name: 'With Icon',
			kind: 'composition',
			html: `<span class="with-icon">${icon('bx-check')}<span>Published</span></span>`,
		},
		{
			name: 'Wrapper',
			kind: 'composition',
			html: `<div class="wrapper"><div class="box" data-box-padding="4">Centered content, with breathing room at both edges.</div></div>`,
		},

		// Utilities
		{
			name: 'Flow',
			kind: 'utility',
			html: `<div class="flow"><h2 class="type-heading-3">Release notes</h2><p>Flow spaces direct siblings while keeping normal document layout.</p><p>Use it for prose, lists, and other content with a natural reading order.</p></div>`,
		},
		{
			name: 'Icon',
			kind: 'utility',
			html: `<span class="with-icon">${icon('bx-check')}Saved</span>`,
		},
		{
			name: 'Region',
			kind: 'utility',
			html: `<section class="region bg-layer-2" data-region-space="6"><div class="wrapper flow" data-flow-space="4"><h2 class="type-heading-3">A section of content</h2><p>Region sets vertical space; Wrapper constrains the content width.</p></div></section>`,
		},
		{
			name: 'Visually Hidden',
			kind: 'utility',
			html: `<a class="button" href="#icon">${icon('bx-info-circle')}<span class="visually-hidden">Read the Icon documentation</span></a>`,
		},
	];
}
