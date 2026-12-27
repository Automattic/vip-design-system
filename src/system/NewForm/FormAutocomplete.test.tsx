/**
 * External dependencies
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { axe } from 'jest-axe';

/**
 * Internal dependencies
 */
import { FormAutocomplete } from './FormAutocomplete';

type AutocompleteProps = Partial< React.ComponentProps< typeof FormAutocomplete > >;

const options = [
	{ value: 'chocolate', label: 'Chocolate' },
	{ value: 'strawberry', label: 'Strawberry Chocolate Vanilla Chocolate Vanilla' },
	{ value: 'vanilla', label: 'Vanilla' },
];

const defaultProps = {
	label: 'This is a label',
	options,
};

describe( '<FormAutocomplete />', () => {
	it( 'renders the FormAutocomplete component', async () => {
		const { container } = render(
			<FormAutocomplete forLabel="my_desert_list" label="This is a label" />
		);

		// Check for accessibility issues
		expect( await axe( container ) ).toHaveNoViolations();
	} );

	it( 'renders the FormAutocomplete component with options', async () => {
		const { container } = render(
			<FormAutocomplete forLabel="my_desert_list" { ...defaultProps } />
		);

		expect( screen.getByLabelText( defaultProps.label ) ).toBeInTheDocument();

		// Check for accessibility issues
		expect( await axe( container ) ).toHaveNoViolations();
	} );

	it( 'forwards input attributes', () => {
		render(
			<FormAutocomplete
				{ ...defaultProps }
				id="dessert-search"
				name="dessert"
				aria-describedby="dessert-help"
			/>
		);

		const input = screen.getByLabelText( defaultProps.label );

		expect( input ).toHaveAttribute( 'id', 'dessert-search' );
		expect( input ).toHaveAttribute( 'name', 'dessert' );
		expect( input ).toHaveAttribute(
			'aria-describedby',
			expect.stringContaining( 'dessert-help' )
		);
	} );

	describe( 'onInputChange', () => {
		const setup = async (
			props: AutocompleteProps = {},
			userOptions?: Parameters< typeof userEvent.setup >[ 0 ]
		) => {
			const onInputChange = jest.fn();
			const user = userEvent.setup( userOptions );

			render(
				<FormAutocomplete
					{ ...defaultProps }
					forLabel="dessert"
					onInputChange={ onInputChange }
					{ ...props }
				/>
			);

			const input = screen.getByLabelText( defaultProps.label );
			await user.click( input );

			return { input, onInputChange, user };
		};

		it.each< [ string, ( user: UserEvent, input: HTMLElement ) => Promise< void > ] >( [
			[
				'backspacing the last character',
				async ( user, input ) => user.type( input, '{Backspace}' ),
			],
			[ 'selecting all and deleting', async ( user, input ) => user.clear( input ) ],
		] )( 'reports an empty query when the input is cleared by %s', async ( _case, clear ) => {
			const { input, onInputChange, user } = await setup();

			await user.type( input, 'C' );
			expect( onInputChange ).toHaveBeenLastCalledWith( 'C' );

			await clear( user, input );

			expect( onInputChange ).toHaveBeenLastCalledWith( '' );
		} );

		// `showAllValues` makes the vendor call `source` for every query, so it is the config
		// where a second `onInputChange` call could sneak back in.
		it.each( [
			[ 'an overlay menu', {} ],
			[ 'showAllValues', { showAllValues: true } ],
		] )( 'reports each typed character exactly once with %s', async ( _case, props ) => {
			const { input, onInputChange, user } = await setup( props );

			await user.type( input, 'Cho' );

			expect( onInputChange.mock.calls ).toEqual( [ [ 'C' ], [ 'Ch' ], [ 'Cho' ] ] );
		} );

		// Two instances rendered without an explicit id share the `forLabel` default, so a
		// document-wide lookup would bind both listeners to whichever input comes first.
		it( 'reports edits to the instance that owns the input', async () => {
			const user = userEvent.setup();
			const first = jest.fn();
			const second = jest.fn();

			const { container } = render(
				<>
					<FormAutocomplete { ...defaultProps } label="First" onInputChange={ first } />
					<FormAutocomplete { ...defaultProps } label="Second" onInputChange={ second } />
				</>
			);

			const [ firstInput, secondInput ] = Array.from(
				container.querySelectorAll( 'input.autocomplete__input' )
			);

			await user.type( firstInput, 'C' );

			expect( first ).toHaveBeenCalledWith( 'C' );
			expect( second ).not.toHaveBeenCalled();

			await user.type( secondInput, 'V' );

			expect( second ).toHaveBeenCalledWith( 'V' );
			expect( first ).toHaveBeenCalledTimes( 1 );
		} );

		// A synchronous call here re-enters React from inside the native `input` listener. In a
		// real browser the consumer's setState then flushes in a microtask before the vendor
		// autocomplete's own handler runs, which writes its stale query back into the controlled
		// input
		it.each( [
			[ 'a typed character', 'C' ],
			[ 'an empty query', '' ],
		] )( 'defers %s out of the native input listener', async ( _case, query ) => {
			jest.useFakeTimers();

			try {
				const { input, onInputChange } = await setup(
					{},
					{
						advanceTimers: jest.advanceTimersByTime,
					}
				);

				fireEvent.input( input, { target: { value: query } } );

				expect( onInputChange ).not.toHaveBeenCalled();

				act( () => jest.advanceTimersByTime( 0 ) );

				expect( onInputChange.mock.calls ).toEqual( [ [ query ] ] );
			} finally {
				jest.useRealTimers();
			}
		} );

		it( 'coalesces rapid undebounced edits into the latest value', async () => {
			jest.useFakeTimers();

			try {
				const { input, onInputChange } = await setup(
					{},
					{
						advanceTimers: jest.advanceTimersByTime,
					}
				);

				fireEvent.input( input, { target: { value: 'C' } } );
				fireEvent.input( input, { target: { value: 'Ch' } } );
				fireEvent.input( input, { target: { value: 'Cho' } } );

				act( () => jest.advanceTimersByTime( 0 ) );

				expect( onInputChange.mock.calls ).toEqual( [ [ 'Cho' ] ] );
			} finally {
				jest.useRealTimers();
			}
		} );

		it( 'drops a pending call when the component unmounts', () => {
			jest.useFakeTimers();

			try {
				const onInputChange = jest.fn();

				const { unmount } = render(
					<FormAutocomplete
						{ ...defaultProps }
						forLabel="dessert"
						onInputChange={ onInputChange }
					/>
				);

				fireEvent.input( screen.getByLabelText( defaultProps.label ), {
					target: { value: 'Cho' },
				} );
				unmount();

				act( () => jest.advanceTimersByTime( 0 ) );

				expect( onInputChange ).not.toHaveBeenCalled();
			} finally {
				jest.useRealTimers();
			}
		} );

		it( 'reports the empty query after the debounce elapses', async () => {
			jest.useFakeTimers();

			try {
				const { input, onInputChange, user } = await setup(
					{ debounce: 300, minLength: 2 },
					{ advanceTimers: jest.advanceTimersByTime }
				);

				await user.type( input, 'Cho' );
				act( () => jest.advanceTimersByTime( 300 ) );
				expect( onInputChange ).toHaveBeenLastCalledWith( 'Cho' );

				await user.clear( input );
				expect( onInputChange ).toHaveBeenCalledTimes( 1 );

				act( () => jest.advanceTimersByTime( 300 ) );

				expect( onInputChange ).toHaveBeenLastCalledWith( '' );
			} finally {
				jest.useRealTimers();
			}
		} );
	} );

	describe( 'source', () => {
		type Populate = ( results: string[] ) => void;
		type Source = ( query: string, populate: Populate ) => unknown;

		const NO_RESULTS = 'No results found. Type to search.';
		// The spinner is the only icon outside the vendor's wrapper (the `showAllValues` arrow is inside).
		const spinner = () =>
			Array.from( document.querySelectorAll( '.vip-form-autocomplete-component svg' ) ).find(
				icon => ! icon.closest( '.autocomplete__wrapper' )
			) ?? null;

		const setup = async ( props: AutocompleteProps = {}, customSource?: Source ) => {
			jest.useFakeTimers();

			const searches: { query: string; populate: Populate }[] = [];
			const source = jest.fn(
				customSource ??
					( ( query: string, populate: Populate ) => {
						searches.push( { query, populate } );
					} )
			);
			// Timers user-event runs between its own events are wrapped in `act`, so state they set
			// renders before the next assertion.
			const user = userEvent.setup( {
				advanceTimers: ms => act( () => jest.advanceTimersByTime( ms ) ),
			} );

			const onSubmit = jest.fn( ( event: React.FormEvent ) => event.preventDefault() );

			const { unmount } = render(
				<form onSubmit={ onSubmit }>
					<FormAutocomplete
						label={ defaultProps.label }
						forLabel="dessert"
						source={ source }
						{ ...props }
					/>
					<button type="submit">Save</button>
				</form>
			);

			const input = screen.getByLabelText( defaultProps.label );
			await user.click( input );

			return { input, onSubmit, searches, source, unmount, user };
		};

		// Lets the vendor's 100 ms polling find an edit. Each step is its own `act`, because React
		// renders between timers in a browser and only at the end of an `act` here.
		const waitForPolling = () => {
			for ( let step = 0; step < 3; step++ ) {
				act( () => jest.advanceTimersByTime( 100 ) );
			}
		};

		// Lets promises returned by a source settle.
		const flushPromises = () => act( () => Promise.resolve() );

		afterEach( () => {
			jest.useRealTimers();
		} );

		it.each( [
			[ 'without a debounce', 0 ],
			[ 'with a debounce', 300 ],
		] )(
			'shows the loading message and spinner until the results arrive %s',
			async ( _case, debounce ) => {
				const { input, searches, user } = await setup( { debounce } );

				await user.type( input, 'Cho' );

				expect( screen.getByText( 'Loading…' ) ).toBeInTheDocument();
				expect( screen.queryByText( NO_RESULTS ) ).not.toBeInTheDocument();
				expect( spinner() ).toBeInTheDocument();

				act( () => jest.advanceTimersByTime( debounce ) );
				act( () => searches[ searches.length - 1 ].populate( [] ) );

				expect( searches[ searches.length - 1 ].query ).toBe( 'Cho' );
				expect( screen.getByText( NO_RESULTS ) ).toBeInTheDocument();
				expect( screen.queryByText( 'Loading…' ) ).not.toBeInTheDocument();
				expect( spinner() ).not.toBeInTheDocument();
			}
		);

		it.each( [
			[ 'without a debounce', 0 ],
			[ 'with a debounce', 300 ],
		] )(
			'replaces the previous results with the loading message while typing %s',
			async ( _case, debounce ) => {
				const { input, searches, user } = await setup( { debounce } );

				await user.type( input, 'Ch' );
				act( () => jest.advanceTimersByTime( debounce ) );
				act( () => searches[ searches.length - 1 ].populate( [ 'Cherry', 'Chocolate' ] ) );
				expect( screen.getByRole( 'option', { name: 'Cherry' } ) ).toBeInTheDocument();

				await user.type( input, 'o' );

				expect( screen.queryByRole( 'option', { name: 'Cherry' } ) ).not.toBeInTheDocument();
				expect( screen.getByText( 'Loading…' ) ).toBeInTheDocument();

				act( () => jest.advanceTimersByTime( debounce ) );
				act( () => searches[ searches.length - 1 ].populate( [ 'Chocolate' ] ) );

				expect( screen.getByRole( 'option', { name: 'Chocolate' } ) ).toBeInTheDocument();
				expect( screen.queryByText( 'Loading…' ) ).not.toBeInTheDocument();
			}
		);

		it( 'ignores results for a query that is no longer current', async () => {
			const { input, searches, user } = await setup();

			await user.type( input, 'Ch' );
			await user.type( input, 'o' );

			const [ older, newer ] = searches.slice( -2 );
			expect( [ older.query, newer.query ] ).toEqual( [ 'Ch', 'Cho' ] );

			act( () => newer.populate( [ 'Chocolate' ] ) );
			act( () => older.populate( [ 'Cherry' ] ) );

			expect( screen.getByRole( 'option', { name: 'Chocolate' } ) ).toBeInTheDocument();
			expect( screen.queryByRole( 'option', { name: 'Cherry' } ) ).not.toBeInTheDocument();
		} );

		// The vendor updates its query with `setState`, so it is not current yet while a
		// synchronous source runs.
		it.each( [
			[ 'on the first character', 0, 'C' ],
			[ 'at minLength', 3, 'Cho' ],
		] )( 'shows the results of a synchronous source %s', async ( _case, minLength, text ) => {
			const { input, user } = await setup( { minLength }, ( _query, populate ) =>
				populate( [ 'Chocolate' ] )
			);

			await user.type( input, text );

			expect( screen.getByRole( 'option', { name: 'Chocolate' } ) ).toBeInTheDocument();
			expect( spinner() ).not.toBeInTheDocument();
		} );

		// The vendor polls the input for edits that fire no `input` event, such as those of speech
		// recognition software.
		it( 'shows the results of an edit found by polling', async () => {
			const { input, searches } = await setup();

			( input as HTMLInputElement ).value = 'Cho';
			act( () => jest.advanceTimersByTime( 100 ) );
			act( () => searches[ searches.length - 1 ].populate( [ 'Chocolate' ] ) );

			expect( searches.map( search => search.query ) ).toEqual( [ 'Cho' ] );
			expect( screen.getByRole( 'option', { name: 'Chocolate' } ) ).toBeInTheDocument();
		} );

		it( 'stops loading when the source throws', async () => {
			const { input, user } = await setup( { debounce: 300 }, () => {
				throw new Error( 'Search failed' );
			} );

			await user.type( input, 'Cho' );

			// Caught inside `act`, which drops queued updates when its callback throws.
			let error: unknown;
			act( () => {
				try {
					jest.advanceTimersByTime( 300 );
				} catch ( thrown ) {
					error = thrown;
				}
			} );

			expect( error ).toEqual( new Error( 'Search failed' ) );
			expect( spinner() ).not.toBeInTheDocument();
			expect( screen.queryByText( 'Loading…' ) ).not.toBeInTheDocument();
		} );

		it( 'stops loading without an unhandled rejection when the source handled its error', async () => {
			const onUnhandled = jest.fn();
			process.on( 'unhandledRejection', onUnhandled );

			try {
				const { user } = await setup( {}, () => {
					const request = Promise.reject( new Error( 'Search failed' ) );
					void request.catch( () => {} );
					return request;
				} );

				await user.keyboard( 'Cho' );
				// Node reports unhandled rejections once the microtasks have run.
				jest.useRealTimers();
				await act( () => new Promise( resolve => setTimeout( resolve, 0 ) ) );

				expect( spinner() ).not.toBeInTheDocument();
				expect( screen.getByText( NO_RESULTS ) ).toBeInTheDocument();
				expect( onUnhandled ).not.toHaveBeenCalled();
			} finally {
				process.off( 'unhandledRejection', onUnhandled );
			}
		} );

		it( 'does not search after unmounting during the debounce', async () => {
			const { source, unmount, user } = await setup( { debounce: 300, showAllValues: true } );
			act( () => jest.advanceTimersByTime( 300 ) );
			source.mockClear();

			await user.keyboard( 'Cho' );
			unmount();
			act( () => jest.advanceTimersByTime( 300 ) );

			expect( source ).not.toHaveBeenCalled();
		} );

		it( 'keeps loading when an older async search settles first', async () => {
			const pending: { query: string; populate: Populate; settle: () => void }[] = [];
			const { input, user } = await setup(
				{},
				( query, populate ) =>
					new Promise< void >( resolve => {
						pending.push( { query, populate, settle: resolve } );
					} )
			);

			await user.type( input, 'Ch' );
			await user.type( input, 'o' );

			const [ older, newer ] = pending.slice( -2 );
			older.settle();
			await flushPromises();

			expect( screen.getByText( 'Loading…' ) ).toBeInTheDocument();

			act( () => newer.populate( [ 'Chocolate' ] ) );

			expect( screen.getByRole( 'option', { name: 'Chocolate' } ) ).toBeInTheDocument();
		} );

		// A promise from another realm (an iframe) fails `instanceof Promise`, like a thenable.
		it.each( [
			[ 'a promise', () => Promise.resolve() ],
			[
				'a promise-like object',
				() => ( { then: ( resolve: () => void ) => Promise.resolve().then( resolve ) } ),
			],
		] )(
			'stops loading when an async source returns %s without results',
			async ( _case, settle ) => {
				// The shape of a consumer that skips short queries with an early return.
				const { input, user } = await setup( { debounce: 150 }, ( query, populate ) => {
					if ( query.length >= 3 ) {
						populate( [] );
					}
					return settle();
				} );

				await user.type( input, 'Ch' );
				act( () => jest.advanceTimersByTime( 150 ) );
				await flushPromises();

				expect( screen.queryByText( 'Loading…' ) ).not.toBeInTheDocument();
				expect( screen.getByText( NO_RESULTS ) ).toBeInTheDocument();
			}
		);

		it.each( [
			[ 'without a debounce', 0 ],
			[ 'with a debounce', 300 ],
		] )( 'shows nothing and does not search below minLength %s', async ( _case, debounce ) => {
			const { input, searches, user } = await setup( { debounce, minLength: 3 } );

			await user.type( input, 'Ch' );
			act( () => jest.advanceTimersByTime( debounce ) );

			expect( searches ).toEqual( [] );
			expect( screen.queryByText( NO_RESULTS ) ).not.toBeInTheDocument();
			expect( screen.queryByText( 'Loading…' ) ).not.toBeInTheDocument();
		} );

		it( 'ignores results that arrive after the query drops below minLength', async () => {
			const { input, searches, user } = await setup( { minLength: 3 } );

			await user.type( input, 'Cho' );
			await user.type( input, '{Backspace}' );
			act( () => searches[ searches.length - 1 ].populate( [ 'Chocolate' ] ) );

			expect( searches.map( search => search.query ) ).toEqual( [ 'Cho' ] );
			expect( screen.queryByRole( 'option' ) ).not.toBeInTheDocument();
		} );

		// With `showAllValues` the vendor calls `source` for every query, so short ones are
		// skipped here instead.
		it.each( [
			[ 'without a debounce', 0 ],
			[ 'with a debounce', 300 ],
		] )(
			'skips queries below minLength and clears the previous results with showAllValues %s',
			async ( _case, debounce ) => {
				const { input, searches, user } = await setup( {
					debounce,
					minLength: 3,
					showAllValues: true,
				} );

				await user.type( input, 'Cho' );
				act( () => jest.advanceTimersByTime( debounce ) );
				act( () => searches[ searches.length - 1 ].populate( [ 'Chocolate' ] ) );
				expect( screen.getByRole( 'option', { name: 'Chocolate' } ) ).toBeInTheDocument();

				// `keyboard`, not `type`: clicking the input would start a new search for 'Cho' first.
				await user.keyboard( '{Backspace}' );
				act( () => jest.advanceTimersByTime( debounce ) );

				const queries = searches.map( search => search.query );
				expect( queries.filter( query => query && query.length < 3 ) ).toEqual( [] );
				expect( screen.queryByRole( 'option' ) ).not.toBeInTheDocument();
				// The vendor shows no row below minLength, so the spinner is the only loading sign.
				expect( spinner() ).not.toBeInTheDocument();
			}
		);

		it.each( [
			[ 'cleared', 0, ( user: UserEvent, input: HTMLElement ) => user.clear( input ) ],
			[
				'shortened below minLength',
				3,
				( user: UserEvent, input: HTMLElement ) => user.type( input, '{Backspace}' ),
			],
			// Set without an `input` event, as speech recognition software does; the vendor's
			// polling finds the edit.
			[
				'cleared without an input event',
				0,
				( _user: UserEvent, input: HTMLElement ) => {
					( input as HTMLInputElement ).value = '';
					return Promise.resolve();
				},
			],
			[
				'shortened below minLength without an input event',
				3,
				( _user: UserEvent, input: HTMLElement ) => {
					( input as HTMLInputElement ).value = 'Ch';
					return Promise.resolve();
				},
			],
		] )( 'cancels a debounced search when the input is %s', async ( _case, minLength, edit ) => {
			const { input, searches, user } = await setup( { debounce: 300, minLength } );

			await user.type( input, 'Cho' );
			await edit( user, input );
			act( () => jest.advanceTimersByTime( 300 ) );

			expect( searches ).toEqual( [] );
			expect( spinner() ).not.toBeInTheDocument();
		} );

		it.each( [
			[ 'cleared', 0, '' ],
			[ 'shortened below minLength', 3, 'Ch' ],
		] )(
			'stops loading when polling finds the input %s after the request started',
			async ( _case, minLength, text ) => {
				const { input, searches, user } = await setup( { minLength } );

				await user.keyboard( 'Cho' );
				expect( spinner() ).toBeInTheDocument();

				// The source never answers this search.
				( input as HTMLInputElement ).value = text;
				waitForPolling();

				expect( spinner() ).not.toBeInTheDocument();
				expect( screen.queryByText( 'Loading…' ) ).not.toBeInTheDocument();

				( input as HTMLInputElement ).value = 'Cho';
				waitForPolling();
				act( () => searches[ searches.length - 1 ].populate( [ 'Chocolate' ] ) );

				expect( searches.map( search => search.query ).slice( -2 ) ).toEqual( [ 'Cho', 'Cho' ] );
				expect( screen.getByRole( 'option', { name: 'Chocolate' } ) ).toBeInTheDocument();
			}
		);

		it( 'does not start a debounced search when the input is cleared just before it', async () => {
			const { input, searches, user } = await setup( { debounce: 300 } );

			await user.keyboard( 'Cho' );
			act( () => jest.advanceTimersByTime( 299 ) );
			( input as HTMLInputElement ).value = '';
			act( () => jest.advanceTimersByTime( 1 ) );

			expect( searches ).toEqual( [] );
			expect( spinner() ).not.toBeInTheDocument();
		} );

		it( 'keeps the pending search when the text is only gone between two polls', async () => {
			const { input, searches, user } = await setup();

			// The vendor polls every 100 ms from mount, and the pending search is checked 50 ms later.
			act( () => jest.advanceTimersByTime( 50 ) );
			await user.keyboard( 'Cho' );
			act( () => jest.advanceTimersByTime( 90 ) );
			( input as HTMLInputElement ).value = '';
			act( () => jest.advanceTimersByTime( 20 ) );
			( input as HTMLInputElement ).value = 'Cho';
			waitForPolling();

			expect( screen.getByText( 'Loading…' ) ).toBeInTheDocument();

			act( () => searches[ searches.length - 1 ].populate( [ 'Chocolate' ] ) );
			expect( screen.getByRole( 'option', { name: 'Chocolate' } ) ).toBeInTheDocument();
		} );

		it( 'ignores results that arrive after the input is cleared', async () => {
			const { input, searches, user } = await setup();

			await user.type( input, 'Cho' );
			await user.clear( input );
			act( () => jest.advanceTimersByTime( 0 ) );

			expect( spinner() ).not.toBeInTheDocument();

			act( () => searches[ searches.length - 1 ].populate( [ 'Chocolate' ] ) );

			expect( screen.queryByRole( 'option' ) ).not.toBeInTheDocument();
		} );

		it( 'shows results for the empty query with showAllValues', async () => {
			const { searches } = await setup( { showAllValues: true } );

			act( () => searches[ searches.length - 1 ].populate( [ 'Chocolate' ] ) );

			expect( searches[ searches.length - 1 ].query ).toBe( '' );
			expect( screen.getByRole( 'option', { name: 'Chocolate' } ) ).toBeInTheDocument();
		} );

		it( 'focuses the first result when ArrowDown opens the menu with showAllValues', async () => {
			const { input, searches } = await setup( { showAllValues: true } );

			act( () => searches[ searches.length - 1 ].populate( [ 'Chocolate', 'Vanilla' ] ) );
			// The vendor autocomplete reads `keyCode`, which user-event doesn't set.
			fireEvent.keyDown( input, { keyCode: 27 } ); // Escape closes the menu.
			fireEvent.keyDown( input, { keyCode: 40 } ); // ArrowDown reopens it.
			act( () => searches[ searches.length - 1 ].populate( [ 'Chocolate', 'Vanilla' ] ) );

			expect( searches[ searches.length - 1 ].query ).toBe( '' );
			expect( screen.getByRole( 'option', { name: 'Chocolate' } ) ).toHaveFocus();
		} );

		it( 'focuses the first result when ArrowDown is pressed while an empty field loads', async () => {
			const { input, searches } = await setup( { showAllValues: true } );

			fireEvent.keyDown( input, { keyCode: 40 } );
			act( () => searches[ searches.length - 1 ].populate( [ 'Chocolate', 'Vanilla' ] ) );

			expect( searches.map( search => search.query ) ).toEqual( [ '', '' ] );
			expect( screen.getByRole( 'option', { name: 'Chocolate' } ) ).toHaveFocus();
		} );

		it( 'keeps a pending typed search when ArrowDown is pressed with showAllValues', async () => {
			const { input, searches, user } = await setup( { debounce: 300, showAllValues: true } );

			act( () => jest.advanceTimersByTime( 300 ) );
			act( () => searches[ searches.length - 1 ].populate( [ 'Chocolate', 'Vanilla' ] ) );

			// `keyboard`, not `type`: clicking the input would start a search for the empty query.
			await user.keyboard( 'Cho' );
			// Clearing the previous results closed the menu, so ArrowDown asks for every option.
			fireEvent.keyDown( input, { keyCode: 40 } );
			act( () => jest.advanceTimersByTime( 300 ) );
			act( () => searches[ searches.length - 1 ].populate( [ 'Chocolate' ] ) );

			expect( searches.map( search => search.query ) ).toEqual( [ '', 'Cho' ] );
			expect( screen.getByRole( 'option', { name: 'Chocolate' } ) ).toBeInTheDocument();
			expect( screen.queryByRole( 'option', { name: 'Vanilla' } ) ).not.toBeInTheDocument();
		} );

		it( 'reopens every option when ArrowDown follows Escape during a pending typed search', async () => {
			const { input, searches, user } = await setup( { debounce: 300, showAllValues: true } );

			act( () => jest.advanceTimersByTime( 300 ) );
			act( () => searches[ searches.length - 1 ].populate( [ 'Chocolate', 'Vanilla' ] ) );

			await user.keyboard( 'Cho' );
			fireEvent.keyDown( input, { keyCode: 27 } );
			fireEvent.keyDown( input, { keyCode: 40 } );
			act( () => jest.advanceTimersByTime( 300 ) );
			act( () => searches[ searches.length - 1 ].populate( [ 'Chocolate', 'Vanilla' ] ) );

			expect( searches.map( search => search.query ) ).toEqual( [ '', '' ] );
			expect( screen.getByRole( 'option', { name: 'Chocolate' } ) ).toHaveFocus();
			expect( screen.getByRole( 'option', { name: 'Vanilla' } ) ).toBeInTheDocument();
		} );

		it.each( [
			[ 'without a debounce', 0 ],
			[ 'with a debounce', 300 ],
		] )( 'does not submit the form on Enter during a search %s', async ( _case, debounce ) => {
			const onChange = jest.fn();
			const { onSubmit, searches, user } = await setup( { debounce, onChange } );

			await user.keyboard( 'Ch' );
			act( () => jest.advanceTimersByTime( debounce ) );
			act( () => searches[ searches.length - 1 ].populate( [ 'Cherry', 'Chocolate' ] ) );
			await user.keyboard( 'o' );
			await user.keyboard( '{Enter}' );

			expect( screen.getByText( 'Loading…' ) ).toBeInTheDocument();
			expect( onSubmit ).not.toHaveBeenCalled();
			expect( onChange ).not.toHaveBeenCalled();
		} );

		it( 'submits the form on Enter once the search ends without results', async () => {
			const { onSubmit, searches, user } = await setup();

			await user.keyboard( 'Cho' );
			act( () => searches[ searches.length - 1 ].populate( [] ) );
			await user.keyboard( '{Enter}' );

			expect( onSubmit ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'submits the form on Enter after Escape dismisses a pending search', async () => {
			const { input, onSubmit, user } = await setup();

			await user.keyboard( 'Cho' );
			fireEvent.keyDown( input, { keyCode: 27 } );
			await user.keyboard( '{Enter}' );

			expect( onSubmit ).toHaveBeenCalledTimes( 1 );
		} );

		// The vendor searches again only when the length changes, so the pending search goes on.
		it.each( [
			[ 'typed', ( input: HTMLElement ) => fireEvent.input( input, { target: { value: 'Chi' } } ) ],
			[
				'found by polling',
				( input: HTMLElement ) => {
					( input as HTMLInputElement ).value = 'Chi';
					act( () => jest.advanceTimersByTime( 100 ) );
				},
			],
		] )(
			'does not submit the form on Enter after an edit of the same length %s',
			async ( _case, edit ) => {
				const { input, onSubmit, searches, user } = await setup();

				await user.keyboard( 'Cho' );
				edit( input );
				await user.keyboard( '{Enter}' );

				expect( searches[ searches.length - 1 ].query ).toBe( 'Cho' );
				expect( screen.getByText( 'Loading…' ) ).toBeInTheDocument();
				expect( onSubmit ).not.toHaveBeenCalled();
			}
		);

		it( 'keeps the search typed after Escape when Enter or ArrowDown is pressed', async () => {
			const { input, onSubmit, searches, user } = await setup( { showAllValues: true } );

			await user.keyboard( 'Cho' );
			fireEvent.keyDown( input, { keyCode: 27 } );
			await user.keyboard( 'c' );
			await user.keyboard( '{Enter}' );
			fireEvent.keyDown( input, { keyCode: 40 } );

			expect( onSubmit ).not.toHaveBeenCalled();
			expect( searches[ searches.length - 1 ].query ).toBe( 'Choc' );
		} );

		it.each< [ string, ( context: Awaited< ReturnType< typeof setup > > ) => Promise< void > ] >( [
			[ 'the field is focused', async () => {} ],
			[
				'the field is emptied',
				async ( { searches, user } ) => {
					act( () => searches[ searches.length - 1 ].populate( [ 'Chocolate', 'Vanilla' ] ) );
					await user.keyboard( 'C{Backspace}' );
				},
			],
			[
				'ArrowDown follows a query without results',
				async ( { input, searches, user } ) => {
					await user.keyboard( 'Zzz' );
					act( () => searches[ searches.length - 1 ].populate( [] ) );
					fireEvent.keyDown( input, { keyCode: 40 } );
				},
			],
		] )(
			'does not submit the form on Enter while every option loads after %s',
			async ( _case, load ) => {
				const context = await setup( { showAllValues: true } );

				await load( context );
				waitForPolling();
				await context.user.keyboard( '{Enter}' );

				expect( context.searches[ context.searches.length - 1 ].query ).toBe( '' );
				expect( spinner() ).toBeInTheDocument();
				expect( context.onSubmit ).not.toHaveBeenCalled();
			}
		);

		it( 'submits the form on Enter below minLength with showAllValues', async () => {
			const { onSubmit, user } = await setup( { minLength: 3, showAllValues: true } );

			await user.keyboard( 'Ch' );
			await user.keyboard( '{Enter}' );

			expect( onSubmit ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'keeps the menu closed when results arrive after an option is picked', async () => {
			const { input, onSubmit, searches, user } = await setup( { showAllValues: true } );

			await user.keyboard( 'Cho' );
			act( () => searches[ searches.length - 1 ].populate( [ 'Chocolate' ] ) );
			// Emptying the field loads every option while the previous ones are still listed.
			await user.clear( input );
			await user.click( screen.getByRole( 'option', { name: 'Chocolate' } ) );

			expect( searches[ searches.length - 1 ].query ).toBe( '' );
			expect( spinner() ).not.toBeInTheDocument();

			act( () => searches[ searches.length - 1 ].populate( [ 'Chocolate', 'Vanilla' ] ) );
			await user.keyboard( '{Enter}' );

			expect( input ).toHaveValue( 'Chocolate' );
			expect( input ).toHaveAttribute( 'aria-expanded', 'false' );
			expect( onSubmit ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'submits the form on Enter after polling finds the query shortened below minLength', async () => {
			const { input, onSubmit, searches, user } = await setup( { minLength: 3 } );

			await user.keyboard( 'Cho' );
			( input as HTMLInputElement ).value = 'Ch';
			act( () => jest.advanceTimersByTime( 100 ) );
			await user.keyboard( '{Enter}' );
			act( () => searches[ 0 ].populate( [ 'Chocolate' ] ) );

			expect( searches.map( search => search.query ) ).toEqual( [ 'Cho' ] );
			expect( onSubmit ).toHaveBeenCalledTimes( 1 );
			expect( screen.queryByRole( 'option' ) ).not.toBeInTheDocument();
		} );

		it( 'keeps the menu closed when results arrive after Escape', async () => {
			const { input, searches, user } = await setup( { showAllValues: true } );

			await user.keyboard( 'Cho' );
			fireEvent.keyDown( input, { keyCode: 27 } );
			act( () => searches[ searches.length - 1 ].populate( [ 'Chocolate' ] ) );

			expect( input ).toHaveAttribute( 'aria-expanded', 'false' );
			expect( spinner() ).not.toBeInTheDocument();

			fireEvent.keyDown( input, { keyCode: 40 } );
			act( () => searches[ searches.length - 1 ].populate( [ 'Chocolate', 'Vanilla' ] ) );

			expect( searches[ searches.length - 1 ].query ).toBe( '' );
			expect( screen.getByRole( 'option', { name: 'Chocolate' } ) ).toHaveFocus();
		} );

		it.each( [
			[ 'before', true ],
			[ 'after', false ],
		] )(
			'shows the results of a search dismissed with Escape when they arrive %s focus returns',
			async ( _case, arrivesFirst ) => {
				const { input, searches, user } = await setup();
				const answer = () =>
					act( () => searches[ searches.length - 1 ].populate( [ 'Chocolate' ] ) );

				await user.keyboard( 'Cho' );
				fireEvent.keyDown( input, { keyCode: 27 } );
				await user.tab();
				if ( arrivesFirst ) {
					answer();
				}
				await user.tab( { shift: true } );
				if ( ! arrivesFirst ) {
					answer();
				}

				expect( input ).toHaveAttribute( 'aria-expanded', 'true' );
				expect( screen.getByRole( 'option', { name: 'Chocolate' } ) ).toBeInTheDocument();
				expect( screen.queryByText( NO_RESULTS ) ).not.toBeInTheDocument();
			}
		);

		it( 'shows every answer of a source that populates twice', async () => {
			const { searches, user } = await setup();

			await user.keyboard( 'Cho' );
			act( () => searches[ searches.length - 1 ].populate( [ 'Cached' ] ) );
			act( () => searches[ searches.length - 1 ].populate( [ 'Chocolate' ] ) );

			expect( screen.getByRole( 'option', { name: 'Chocolate' } ) ).toBeInTheDocument();
			expect( screen.queryByRole( 'option', { name: 'Cached' } ) ).not.toBeInTheDocument();
		} );

		// With `showAllValues` the vendor asks for the same query again on a click.
		it( 'keeps the results when the field is clicked with showAllValues', async () => {
			const { input, searches, user } = await setup( { showAllValues: true } );

			await user.keyboard( 'Cho' );
			act( () => searches[ searches.length - 1 ].populate( [ 'Chocolate' ] ) );
			await user.click( input );

			expect( searches.map( search => search.query ).slice( -2 ) ).toEqual( [ 'Cho', 'Cho' ] );
			expect( input ).toHaveAttribute( 'aria-expanded', 'true' );
			expect( screen.getByRole( 'option', { name: 'Chocolate' } ) ).toBeInTheDocument();
		} );

		it( 'moves the focus to the input when an edit found by polling removes the focused option', async () => {
			const { input, searches, user } = await setup();

			await user.keyboard( 'Cho' );
			act( () => searches[ searches.length - 1 ].populate( [ 'Chocolate' ] ) );
			fireEvent.keyDown( input, { keyCode: 40 } );
			expect( screen.getByRole( 'option', { name: 'Chocolate' } ) ).toHaveFocus();

			( input as HTMLInputElement ).value = 'Choco';
			act( () => jest.advanceTimersByTime( 100 ) );

			expect( input ).toHaveFocus();
			expect( screen.getByText( 'Loading…' ) ).toBeInTheDocument();
		} );

		it.each( [
			[ 'empties the field', '' ],
			[ 'restores the picked option', 'Chocolate' ],
		] )( 'drops the pending search when resetOnBlur %s', async ( _case, picked ) => {
			const { input, searches, user } = await setup( { resetOnBlur: true } );

			await user.keyboard( 'Cho' );
			if ( picked ) {
				act( () => searches[ searches.length - 1 ].populate( [ picked ] ) );
				await user.click( screen.getByRole( 'option', { name: picked } ) );
				await user.keyboard( 's' );
			}
			expect( spinner() ).toBeInTheDocument();

			// The browser renders between the `blur` and `focusout` events of a user's Tab.
			fireEvent( input, new FocusEvent( 'blur' ) );
			act( () => jest.advanceTimersByTime( 10 ) );

			expect( input ).toHaveValue( picked );
			expect( spinner() ).not.toBeInTheDocument();

			act( () => searches[ searches.length - 1 ].populate( [ 'Vanilla' ] ) );
			expect( screen.queryByRole( 'option', { name: 'Vanilla' } ) ).not.toBeInTheDocument();
		} );

		// When a script moves the focus, the vendor's blur handler puts the typed text back.
		it( 'keeps the pending search when resetOnBlur leaves the typed text in place', async () => {
			const { input, searches, user } = await setup( { resetOnBlur: true } );

			await user.keyboard( 'Cho' );
			act( () => screen.getByRole( 'button', { name: 'Save' } ).focus() );
			act( () => jest.advanceTimersByTime( 10 ) );
			act( () => input.focus() );

			expect( input ).toHaveValue( 'Cho' );
			expect( screen.getByText( 'Loading…' ) ).toBeInTheDocument();

			act( () => searches[ searches.length - 1 ].populate( [ 'Chocolate' ] ) );
			expect( screen.getByRole( 'option', { name: 'Chocolate' } ) ).toBeInTheDocument();
		} );

		it( 'announces the loading message, not "No search results", during a slow search', async () => {
			const { input, user } = await setup();

			await user.type( input, 'Cho' );
			act( () => jest.advanceTimersByTime( 1500 ) );

			const announcements = screen
				.getAllByRole( 'status', { hidden: true } )
				.map( status => status.textContent );

			expect( announcements ).toContain( 'Loading…' );
			expect( announcements ).not.toContain( 'No search results' );
		} );

		it( 'announces the results for the empty query with showAllValues and minLength', async () => {
			const { searches, user } = await setup( { minLength: 3, showAllValues: true } );
			const announcements = () =>
				screen
					.getAllByRole( 'status', { hidden: true } )
					.map( status => status.textContent?.trim() );

			act( () => searches[ searches.length - 1 ].populate( [ 'Chocolate' ] ) );
			act( () => jest.advanceTimersByTime( 1500 ) );

			expect( announcements() ).toContain( '1 result is available.' );

			await user.keyboard( 'Ch' );
			act( () => jest.advanceTimersByTime( 1500 ) );

			expect( announcements() ).toContain( 'Type in 3 or more characters for results' );
		} );

		// Blurring with `resetOnBlur` changes `inputQuery` but not the vendor's query.
		it( 'still asks for minLength characters after focus leaves and returns with showAllValues', async () => {
			const { input, user } = await setup( {
				minLength: 3,
				resetOnBlur: true,
				showAllValues: true,
			} );
			const announcements = () =>
				screen
					.getAllByRole( 'status', { hidden: true } )
					.map( status => status.textContent?.trim() );

			await user.keyboard( 'Va' );
			await user.tab();
			// Tab, not a click: clicking would start a search and hide the bug.
			await user.tab( { shift: true } );
			act( () => jest.advanceTimersByTime( 1500 ) );

			expect( input ).toHaveValue( 'Va' );
			expect( screen.queryByText( NO_RESULTS ) ).not.toBeInTheDocument();
			expect( announcements() ).toContain( 'Type in 3 or more characters for results' );
		} );
	} );

	// With `showAllValues` the vendor asks for every query, so `options` are gated here too.
	it( 'suggests no options below minLength with showAllValues', async () => {
		const user = userEvent.setup();

		render( <FormAutocomplete { ...defaultProps } minLength={ 3 } showAllValues /> );

		const input = screen.getByLabelText( defaultProps.label );
		await user.type( input, 'C' );

		expect( screen.queryByRole( 'option' ) ).not.toBeInTheDocument();

		await user.type( input, 'ho' );

		expect( screen.getByRole( 'option', { name: 'Chocolate' } ) ).toBeInTheDocument();
	} );

	it( 'shows the loading message instead of the no-options message while loading', async () => {
		const user = userEvent.setup();

		render(
			<FormAutocomplete { ...defaultProps } loading loadingMessage={ () => 'Fetching desserts…' } />
		);

		await user.type( screen.getByLabelText( defaultProps.label ), 'Zzz' );

		expect( screen.getByText( 'Fetching desserts…' ) ).toBeInTheDocument();
		expect( screen.queryByText( 'No results found. Type to search.' ) ).not.toBeInTheDocument();
	} );

	describe( 'resetOnBlur', () => {
		// The blur event is dispatched on its own so the assertions cover this component's
		// own blur listener rather than the vendor autocomplete's focusout handling.
		const blur = ( input: HTMLElement ) => {
			act( () => {
				fireEvent.blur( input );
			} );
		};

		const setup = async ( valueProps: AutocompleteProps ) => {
			const onChange = jest.fn();
			const user = userEvent.setup();

			render(
				<FormAutocomplete
					{ ...defaultProps }
					forLabel="dessert"
					resetOnBlur
					showAllValues
					onChange={ onChange }
					{ ...valueProps }
				/>
			);

			const input = screen.getByLabelText( defaultProps.label );

			await user.click( input );
			await user.click( await screen.findByRole( 'option', { name: 'Chocolate' } ) );

			return { input, onChange, user };
		};

		const valueVariants: [ string, AutocompleteProps ][] = [
			[ 'without a value prop', {} ],
			[ 'with an undefined value', { value: undefined } ],
			[ 'with an empty string value', { value: '' } ],
		];

		it.each( valueVariants )(
			'keeps the confirmed selection across blurs %s',
			async ( _case, valueProps ) => {
				const { input, onChange, user } = await setup( valueProps );

				blur( input );

				expect( input ).toHaveValue( 'Chocolate' );

				await user.click( input );
				blur( input );

				expect( input ).toHaveValue( 'Chocolate' );
				expect( onChange ).toHaveBeenCalledTimes( 1 );
				expect( onChange ).toHaveBeenLastCalledWith( options[ 0 ], 'Chocolate' );
			}
		);

		it.each( valueVariants )(
			'restores a partially typed query to the confirmed selection on blur %s',
			async ( _case, valueProps ) => {
				const { input, onChange, user } = await setup( valueProps );

				await user.clear( input );
				await user.keyboard( 'Vanil' );
				blur( input );

				expect( input ).toHaveValue( 'Chocolate' );
				expect( onChange ).toHaveBeenLastCalledWith( options[ 0 ], 'Chocolate' );
			}
		);
	} );

	describe( 'aria-activedescendant', () => {
		const ATTRIBUTE = 'aria-activedescendant';

		const instances = ( count: number, props: AutocompleteProps = {} ) =>
			Array.from( { length: count }, ( _, index ) => (
				<FormAutocomplete
					key={ index }
					{ ...defaultProps }
					forLabel={ `dessert-${ index }` }
					label={ `Dessert ${ index }` }
					{ ...props }
				/>
			) );

		const getInputs = ( container: HTMLElement ) =>
			Array.from( container.querySelectorAll( 'input.autocomplete__input' ) );

		const expectAbsent = ( inputs: Element[] ) =>
			waitFor( () => {
				inputs.forEach( input => expect( input ).not.toHaveAttribute( ATTRIBUTE ) );
			} );

		// Stands in for the vendor autocomplete re-rendering its input.
		const write = ( input: Element, value: string ) => {
			act( () => input.setAttribute( ATTRIBUTE, value ) );
		};

		// The vendor autocomplete reads the legacy `keyCode`, which user-event leaves at 0.
		const pressKey = ( key: string, keyCode: number ) => {
			fireEvent.keyDown( document.activeElement as Element, { key, keyCode } );
		};

		const highlightFirstOption = async ( user: UserEvent, input: Element ) => {
			await user.click( input );
			await screen.findByRole( 'option', { name: 'Chocolate' } );
			pressKey( 'ArrowDown', 40 );
		};

		it( 'is absent on each of 3 idle instances', async () => {
			const { container } = render( <>{ instances( 3 ) }</> );
			const inputs = getInputs( container );

			expect( inputs ).toHaveLength( 3 );
			await expectAbsent( inputs );
		} );

		it( 'passes the axe ARIA value check with two idle instances', async () => {
			const { container } = render( <>{ instances( 2 ) }</> );

			expect(
				await axe( container, {
					runOnly: { type: 'rule', values: [ 'aria-valid-attr-value' ] },
				} )
			).toHaveNoViolations();
		} );

		it( 'points at the highlighted option of its own instance only', async () => {
			const user = userEvent.setup();
			const { container } = render( <>{ instances( 2, { showAllValues: true } ) }</> );
			const [ first, second ] = getInputs( container );

			await highlightFirstOption( user, second );

			const highlighted = container.querySelector( '.autocomplete__option--focused' );
			const activeId = second.getAttribute( ATTRIBUTE );

			expect( activeId ).toBeTruthy();
			expect( activeId ).not.toBe( 'false' );
			expect( activeId ).toBe( highlighted?.id );
			expect( document.getElementById( activeId as string ) ).toBe( highlighted );
			expect( first ).not.toHaveAttribute( ATTRIBUTE );
		} );

		it.each< [ string, ( user: UserEvent ) => void | Promise< void > ] >( [
			[ 'the menu is closed with Escape', () => pressKey( 'Escape', 27 ) ],
			[ 'focus moves away', async user => user.tab() ],
		] )( 'is removed once %s after a highlight', async ( _case, leave ) => {
			const user = userEvent.setup();
			const { container } = render( <>{ instances( 2, { showAllValues: true } ) }</> );
			const second = getInputs( container )[ 1 ];

			await highlightFirstOption( user, second );
			expect( second ).toHaveAttribute( ATTRIBUTE, expect.stringContaining( '__option--' ) );

			await leave( user );

			await expectAbsent( [ second ] );
		} );

		it( 'is removed from the last of 2 instances when rewritten as ""', async () => {
			const { container } = render( <>{ instances( 2 ) }</> );
			const last = getInputs( container )[ 1 ];

			write( last, '' );

			await waitFor( () => expect( last ).not.toHaveAttribute( ATTRIBUTE ) );
		} );

		it( 'covers an instance added later and one mounted again', async () => {
			const { container, rerender, unmount } = render( <>{ instances( 1 ) }</> );

			rerender( <>{ instances( 2 ) }</> );

			const inputs = getInputs( container );

			expect( inputs ).toHaveLength( 2 );
			await expectAbsent( inputs );

			unmount();

			const remounted = getInputs( render( <>{ instances( 2 ) }</> ).container )[ 1 ];

			write( remounted, 'false' );

			await expectAbsent( [ remounted ] );
		} );
	} );
} );
