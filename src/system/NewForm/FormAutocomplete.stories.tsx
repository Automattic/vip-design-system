/** @jsxImportSource theme-ui */

/**
 * Internal dependencies
 */
import { useState, type ComponentProps } from 'react';

import * as Form from '.';

export default {
	title: 'Form/Autocomplete',
	argTypes: {
		placeholder: {
			type: { name: 'string', required: false },
			control: { type: 'text' },
		},
		debounce: {
			type: { name: 'number', required: false },
			control: { type: 'number' },
		},
		label: {
			type: { name: 'string', required: false },
			control: { type: 'text' },
		},
		resetOnBlur: {
			options: [ false, true ],
			control: { type: 'boolean' },
		},
	},
};

const options = [
	{ value: 'chocolate', label: 'Chocolate' },
	{ value: 'strawberry', label: 'Strawberry Chocolate Vanilla Chocolate Vanilla' },
	{ value: 'vanilla', label: 'Vanilla' },
];

const args = {
	label: 'Label',
	options,
	resetOnBlur: false,
	placeholder: 'Start typing...',
};

// eslint-disable-next-line react/prop-types
const DefaultComponent = ( { label = 'Label', width = 250, ...rest } ) => {
	const [ selectedValue, setSelectedValue ] = useState< string | null >( null );
	return (
		<>
			<Form.Root>
				<div sx={ { width } }>
					<Form.Autocomplete
						forLabel="form-autocomplete"
						label={ label }
						onChange={ ( obj, val ) => {
							setSelectedValue( val );
						} }
						{ ...rest }
					/>
				</div>
				<div sx={ { mt: 3 } }>Selected value: { selectedValue }</div>
			</Form.Root>
		</>
	);
};

export const Default = {
	render: ( props: ComponentProps< typeof DefaultComponent > ) => <DefaultComponent { ...props } />,
	args,
};

export const WithAllowCustom = {
	render: ( props: ComponentProps< typeof DefaultComponent > ) => <DefaultComponent { ...props } />,
	args: {
		...args,
		allowCustom: true,
	},
};

export const Inline = {
	render: ( props: ComponentProps< typeof DefaultComponent > ) => <DefaultComponent { ...props } />,
	args: {
		...args,
		isInline: true,
	},
};

export const WithDefaultValue = {
	render: ( props: ComponentProps< typeof DefaultComponent > ) => <DefaultComponent { ...props } />,
	args: {
		...args,
		value: 'Chocolate',
	},
};

export const WithSearchIcon = {
	render: ( props: ComponentProps< typeof DefaultComponent > ) => <DefaultComponent { ...props } />,
	args: {
		...args,
		searchIcon: true,
		placeholder: 'Type to search',
	},
};

export const WithLoading = {
	render: ( props: ComponentProps< typeof DefaultComponent > ) => <DefaultComponent { ...props } />,
	args: {
		...args,
		loading: true,
	},
};

export const WithDebounce = {
	render: () => {
		const [ value, setValue ] = useState< string | null >( null );
		const customArgs = {
			...args,
			minLength: 3,
			debounce: 300,
			onInputChange: ( query: string ) => {
				setValue( query );
			},
		};

		return (
			<>
				Filter: { value }
				<DefaultComponent { ...customArgs } />
			</>
		);
	},
};

export const WithSlowSearchAndDebounce = {
	render: ( props: ComponentProps< typeof DefaultComponent > ) => <DefaultComponent { ...props } />,
	args: {
		...args,
		label: 'Label',
		autoFilter: false,
		minLength: 3,
		required: true,
		debounce: 500,
		loadingMessage: () => 'Searching desserts…',
		source: ( query: string, populateResults: ( results: string[] ) => void ) => {
			if ( ! query || query.length >= 3 ) {
				setTimeout( () => {
					const filteredResults = args.options
						.map( option => option.label )
						.filter( result => result.toLowerCase().indexOf( query?.toLowerCase() ) !== -1 );
					populateResults( filteredResults );
				}, 1000 );
			}
		},
	},
};

export const WithCustomMessages = {
	render: ( props: ComponentProps< typeof DefaultComponent > ) => <DefaultComponent { ...props } />,
	args: {
		...args,
		noOptionsMessage: () => 'No data',
		placeholder: 'Type to search',
	},
};

export const WithErrors = {
	render: ( props: ComponentProps< typeof DefaultComponent > ) => <DefaultComponent { ...props } />,
	args: {
		...args,
		hasError: true,
		errorMessage: 'Please select a value.',
		required: true,
	},
};

export const WithArrow = {
	render: ( props: ComponentProps< typeof DefaultComponent > ) => <DefaultComponent { ...props } />,
	args: {
		...args,
		showAllValues: true,
	},
};

export const WithCustomArrow = {
	render: ( props: ComponentProps< typeof DefaultComponent > ) => <DefaultComponent { ...props } />,
	args: {
		...args,
		showAllValues: true,
		// eslint-disable-next-line react/display-name
		dropdownArrow: () => (
			<span sx={ { position: 'absolute', top: 1, right: 3, pointerEvents: 'none' } }>👇</span>
		),
	},
};

// A consumer that sets state from `onInputChange` used to make the input uneditable, because
// the resulting re-render wrote the vendor autocomplete's stale query back into the controlled
// input. jsdom cannot reproduce it (it never drains microtasks between listeners), so this story
// is the browser repro: clear the field, then type. The text must stick and options must appear.
const ControlledByInputChange = () => {
	const [ query, setQuery ] = useState( 'Chocolate' );

	return (
		<Form.Root>
			<div sx={ { width: 250 } }>
				<Form.Autocomplete
					forLabel="form-autocomplete-controlled"
					label="Flavour"
					options={ options }
					value={ query }
					onInputChange={ setQuery }
					onChange={ ( option, val ) => setQuery( val ?? '' ) }
				/>
			</div>

			<p>
				Parent state: <code>{ JSON.stringify( query ) }</code>
			</p>
		</Form.Root>
	);
};

export const WithStatefulInputChange = {
	render: () => <ControlledByInputChange />,
};
