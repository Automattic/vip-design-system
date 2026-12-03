/**
 * Renders every fixture twice where it can: once as plain HTML and once
 * through its React wrapper. Each rendering sits in an element with
 * `data-fixture="<name>"` and `data-via="html"` or `"react"`, so the headless
 * browser runner can find it.
 *
 * Everything is imported by package name, through the package's `exports`,
 * from the packed tarball that scripts/test-consumer.mjs installs.
 */
import '@automattic/vip-design-system/css';
import sprite from '@automattic/vip-design-system/sprite.svg?url';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { htmlFixtures } from './html-fixtures';
import { reactFixtures } from './react-fixtures';

const html = htmlFixtures(sprite);
const react = new Map(reactFixtures(sprite).map((fixture) => [fixture.name, fixture.element]));
const names = [...new Set([...html.map((fixture) => fixture.name), ...react.keys()])];

function App() {
	return (
		<main className="wrapper region flow" data-flow-space="8">
			<h1 className="type-heading-1">Design system consumer test</h1>
			{names.map((name) => {
				const plain = html.find((fixture) => fixture.name === name);
				const wrapped = react.get(name);
				return (
					<section key={name} className="flow" data-flow-space="4" aria-label={name}>
						<h2 className="type-heading-3">{name}</h2>
						{plain && (
							<div
								data-fixture={name}
								data-via="html"
								dangerouslySetInnerHTML={{ __html: plain.html }}
							/>
						)}
						{wrapped && (
							<div data-fixture={name} data-via="react">
								{wrapped}
							</div>
						)}
					</section>
				);
			})}
		</main>
	);
}

createRoot(document.getElementById('root')!).render(
	<StrictMode>
		<App />
	</StrictMode>
);
