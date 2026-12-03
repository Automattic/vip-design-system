/**
 * React usage of every wrapper the package exports, imported by package name
 * exactly as a product would. TypeScript checks these against the packed
 * type declarations, so a broken or missing type fails the test.
 */
import {
	Badge,
	Box,
	Cluster,
	Cover,
	Flow,
	Frame,
	Grid,
	Reel,
	Region,
	Repel,
	Sidebar,
	Stack,
	Switcher,
	WithIcon,
	Wrapper,
} from '@automattic/vip-design-system';
import type { ReactNode } from 'react';

export type ReactFixture = { name: string; element: ReactNode };

const Items = ({ count }: { count: number }) => (
	<>
		{['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth'].slice(0, count).map((label) => (
			<Box key={label} padding={4}>
				{label} item
			</Box>
		))}
	</>
);

export function reactFixtures(sprite: string): ReactFixture[] {
	return [
		{ name: 'Badge', element: <Badge variant="success">Published</Badge> },
		{
			name: 'Box',
			element: (
				<Box surface="layer-2" padding={6}>
					<p>A surface for related content.</p>
				</Box>
			),
		},
		{
			name: 'Cluster',
			element: (
				<Cluster gap={4}>
					<Items count={3} />
				</Cluster>
			),
		},
		{
			name: 'Cover',
			element: (
				<Cover minHeight="20rem">
					<header>Deployment overview</header>
					<Flow space={4}>
						<h2 className="type-heading-3">Ready to publish</h2>
						<p>The main content stays centered.</p>
					</Flow>
					<footer>Updated just now</footer>
				</Cover>
			),
		},
		{
			name: 'Flow',
			element: (
				<Flow space={4}>
					<h2 className="type-heading-3">Release notes</h2>
					<p>Flow spaces direct siblings.</p>
				</Flow>
			),
		},
		{
			name: 'Frame',
			element: (
				<Frame ratio="16/9">
					<div className="bg-layer-3" />
				</Frame>
			),
		},
		{
			name: 'Grid',
			element: (
				<Grid minItemSize="8rem" gap={4}>
					<Items count={3} />
				</Grid>
			),
		},
		{
			name: 'Reel',
			element: (
				<Reel itemInlineSize="12rem" tabIndex={0} role="region" aria-label="Scrollable items">
					<Items count={6} />
				</Reel>
			),
		},
		{
			name: 'Region',
			element: (
				<Region space={6} render={<section className="bg-layer-2" />}>
					<Wrapper>
						<p>Region sets vertical space; Wrapper constrains the content width.</p>
					</Wrapper>
				</Region>
			),
		},
		{
			name: 'Repel',
			element: (
				<Repel>
					<strong>Deployment</strong>
					<Badge variant="success">Published</Badge>
				</Repel>
			),
		},
		{
			name: 'Sidebar',
			element: (
				<Sidebar width="12rem" gap={4}>
					<Box render={<aside />} padding={4}>
						Sidebar
					</Box>
					<Box render={<article />} padding={4}>
						Main content
					</Box>
				</Sidebar>
			),
		},
		{
			name: 'Stack',
			element: (
				<Stack gap={4}>
					<Items count={3} />
				</Stack>
			),
		},
		{
			name: 'Switcher',
			element: (
				<Switcher gap={4}>
					<Items count={3} />
				</Switcher>
			),
		},
		{
			name: 'With Icon',
			element: (
				<WithIcon>
					<svg className="icon" aria-hidden="true">
						<use href={`${sprite}#bx-check`} />
					</svg>
					Saved
				</WithIcon>
			),
		},
		{
			name: 'Wrapper',
			element: (
				<Wrapper>
					<Box padding={4}>Centered content.</Box>
				</Wrapper>
			),
		},
	];
}
