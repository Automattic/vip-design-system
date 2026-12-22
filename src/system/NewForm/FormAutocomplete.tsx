/** @jsxImportSource theme-ui */

/**
 * External dependencies
 */
import Autocomplete from 'accessible-autocomplete/react';
import classNames, { Argument } from 'classnames';
import React, { ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { Theme, ThemeUIStyleObject } from 'theme-ui';

/**
 * Internal dependencies
 */
import './FormAutocomplete.css';
import { FormSelectArrow } from './FormSelectArrow';
import { FormSelectContent } from './FormSelectContent';
import { FormSelectLoading } from './FormSelectLoading';
import { FormSelectSearch } from './FormSelectSearch';
import { baseControlBorderStyle, inputBaseText } from '../Form/Input.styles';
import { Label } from '../Form/Label';
import { Validation } from '../Form/Validation';

interface ThemeProps extends Theme {
	outline?: Record< string, string >;
}

export interface AutocompleteOption {
	label?: string;
	value?: string;
	options?: AutocompleteOption[];
	[ key: string ]: unknown;
}

// `accessible-autocomplete/react` ships no types; we hold a ref to its class instance to call its imperative API.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AutocompleteInstance = any;

interface SourceSearch {
	/** Waiting on its debounce or its results. */
	isPending: boolean;
	/** Escape closed the menu during this search, so its results must not open it again. */
	isDismissed: boolean;
}

export interface FormAutocompleteProps {
	/**
	 * Whether to filter the options client-side as the user types.
	 * @default true
	 */
	autoFilter?: boolean;
	/** Additional CSS class name(s) applied to the wrapper. */
	className?: Argument;
	/**
	 * Debounce (ms) applied to input/source callbacks.
	 * @default 0
	 */
	debounce?: number;
	/**
	 * How the options menu is displayed.
	 * @default 'overlay'
	 */
	displayMenu?: 'inline' | 'overlay';
	/** Render function for the dropdown arrow. */
	dropdownArrow?: ( config: { className?: string } ) => ReactNode;
	/**
	 * `id`/`htmlFor` value for the input and label.
	 * @default 'vip-autocomplete'
	 */
	forLabel?: string;
	/** ID forwarded to the underlying autocomplete input. Defaults to `forLabel`. */
	id?: string;
	/** Name forwarded to the underlying autocomplete input. */
	name?: string;
	/** IDs of elements that describe the underlying autocomplete input. */
	'aria-describedby'?: string;
	/** Returns the display label for an option. */
	getOptionLabel?: ( option: AutocompleteOption ) => string;
	/** Returns the value for an option. */
	getOptionValue?: ( option: AutocompleteOption ) => string;
	/** Validation message shown when `hasError` is true. */
	errorMessage?: ReactNode;
	/** Whether the field is in an error state. */
	hasError?: boolean;
	/** Whether to render the label inline with the input. */
	isInline?: boolean;
	/** The field label. */
	label?: ReactNode;
	/** Whether the field is in a loading state. */
	loading?: boolean;
	/**
	 * Returns the message shown in place of `noOptionsMessage` while `loading` is true or a
	 * `source` search is pending.
	 * @default () => 'Loading…'
	 */
	loadingMessage?: () => string;
	/**
	 * Minimum query length before the source callback fires, or before `options` are suggested.
	 * Shorter queries show no menu, and screen readers hear how many characters to type.
	 * @default 0
	 */
	minLength?: number;
	/** Returns the message shown when there are no results. */
	noOptionsMessage?: () => string;
	/** Called when a value is confirmed; receives the matched option and the input value. */
	onChange?: ( option: AutocompleteOption | undefined, inputValue: string | null ) => void;
	/** Called when the input value changes. */
	onInputChange?: ( query: string ) => void;
	/** The list of options. */
	options?: AutocompleteOption[];
	/** Whether a selection is required. */
	required?: boolean;
	/** Whether to render a leading search icon. */
	searchIcon?: boolean;
	/**
	 * Whether to show all values (dropdown-style) and render the arrow.
	 * @default false
	 */
	showAllValues?: boolean;
	/**
	 * Resets the input to the selection on blur; returns null if the selection is empty.
	 * @default false
	 */
	resetOnBlur?: boolean;
	/**
	 * Custom source function for fetching results. The field shows `loadingMessage` until
	 * `populateResults` is called or, for a source that returns a promise, until the promise
	 * settles. A source that throws or rejects also ends the search. Async sources must catch and
	 * report their own errors: a rejection is not reported here.
	 * Results for a query that is no longer current are ignored. Typed as returning `unknown` so
	 * both a plain callback and an async function are accepted.
	 */
	source?: ( query: string, populateResults: ( results: string[] ) => void ) => unknown;
	/** The current value. */
	value?: string;
	/**
	 * Whether to allow arbitrary (custom) values not in the options.
	 * @default false
	 */
	allowCustom?: boolean;
	/** Placeholder text forwarded to the underlying autocomplete input. */
	placeholder?: string;
	/** Ref forwarded to the underlying autocomplete instance. */
	ref?: React.Ref< AutocompleteInstance >;
}

const baseBorderTextColors: ThemeUIStyleObject = {
	...baseControlBorderStyle,
	backgroundColor: 'layer.2',
	color: inputBaseText,
	borderRadius: 1,
};

const defaultStyles: ThemeUIStyleObject = {
	width: '100%',
	mb: 2,
	...baseBorderTextColors,

	py: 0,
	minHeight: '36px',
	lineHeight: '36px',
	'&:focus-visible': ( theme: ThemeProps ) => theme.outline,
	'&:focus-within': ( theme: ThemeProps ) => theme.outline,
	'&.autocomplete__input--focused': ( theme: ThemeProps ) => theme.outline,
	'& .autocomplete__input': {
		width: '100%',
		paddingLeft: 3,
		py: 0,
		borderWidth: 0,
		color: 'text',
		minHeight: '36px',
		lineHeight: '36px',
		'&:focus-visible': { outlineWidth: 0, boxShadow: 'none' },
		'&:focus-within': { outlineWidth: 0, boxShadow: 'none' },
		'&.autocomplete__input--focused': { outlineWidth: 0, boxShadow: 'none' },
		'&.autocomplete__input--show-all-values': { paddingRight: 7 },
	},
	'& .autocomplete__menu': {
		...baseBorderTextColors,
	},
	'& .autocomplete__hint, & .autocomplete__input, & .autocomplete__option': {
		fontSize: 'inherit',
	},
	'& .autocomplete__wrapper': {
		width: '100%',
	},
	'& .autocomplete__option': {
		borderColor: baseControlBorderStyle.borderColor,
	},
	'& .autocomplete__option--odd': {
		bg: 'layer.1',
	},
	'& .autocomplete__option:hover, & .autocomplete__option--focused': {
		bg: 'input.background.primary',
		borderColor: 'input.background.primary',
	},
	'& .autocomplete__input--show-all-values': {
		paddingRight: 0,
	},
	'& .autocomplete__hint': {
		border: 'none',
		paddingLeft: 3,
		minHeight: '27px',
		lineHeight: '27px',
	},
};

const inlineStyles: ThemeUIStyleObject = {
	borderWidth: 0,
};

const allowCustomStyles: ThemeUIStyleObject = {
	'& .autocomplete__option--no-results': {
		cursor: 'pointer',
	},
};

const searchIconStyles: ThemeUIStyleObject = {
	'& .autocomplete__input.autocomplete__input': {
		paddingLeft: 6,
	},
};

const DefaultArrow = ( config: { className?: string } ) => (
	<FormSelectArrow className={ config.className } />
);

// Module-scope no-op so the default `onChange` keeps a stable reference across
// renders (an inline `() => {}` default reallocates every render and defeats memoization).
const noop = () => {};

const FormAutocomplete = ( {
	autoFilter = true,
	className,
	debounce = 0,
	displayMenu = 'overlay',
	dropdownArrow = DefaultArrow,
	forLabel = 'vip-autocomplete',
	id,
	name,
	'aria-describedby': ariaDescribedBy,
	getOptionLabel,
	getOptionValue,
	errorMessage,
	hasError,
	isInline,
	label,
	loading,
	loadingMessage = () => 'Loading…',
	minLength = 0,
	noOptionsMessage = () => 'No results found. Type to search.',
	onChange = noop,
	onInputChange,
	options = [],
	required,
	searchIcon,
	showAllValues = false,
	resetOnBlur = false, // resets the input value to the selection if the input is blurred. Returns null if selection is empty
	source,
	value,
	allowCustom = false,
	ref,
	...props
}: FormAutocompleteProps ) => {
	const inputId = id ?? forLabel;
	const [ isDirty, setIsDirty ] = useState( false );
	const [ selectedValue, setSelectedValue ] = useState( value || '' );
	const [ inputQuery, setInputQuery ] = useState( value );
	const debounceTimeout = React.useRef< ReturnType< typeof setTimeout > | null >( null );
	// Whether a `source` search is waiting on its debounce or its results. The vendor
	// autocomplete shows `tNoResults` whenever it holds no options, searching or not.
	const [ isSearching, setIsSearching ] = useState( false );
	// The last query the vendor asked results for. Unlike `inputQuery`, blur and confirm don't
	// change it.
	const [ sourceQuery, setSourceQuery ] = useState( value ?? '' );
	// The latest `source` search, or null once it is cancelled. An older one can't end it or
	// overwrite its results.
	const latestSearch = React.useRef< SourceSearch | null >( null );
	// The debounce timer of the pending `source` search.
	const sourceTimer = React.useRef< ReturnType< typeof setTimeout > | null >( null );
	const wrapperRef = React.useRef< HTMLDivElement >( null );
	const getInput = useCallback(
		() => wrapperRef.current?.querySelector< HTMLInputElement >( 'input[role="combobox"]' ),
		[]
	);
	// The input's current text. The vendor's `state.query` still holds the previous query while a
	// synchronous `source` runs, and its polling for edits that fire no `input` event (from
	// assistive software) calls `source` without our listener seeing the change.
	const inputText = useCallback( () => getInput()?.value ?? '', [ getInput ] );
	const fallbackRef = React.useRef< AutocompleteInstance >( null );
	const acRef = (
		ref && typeof ref !== 'function' ? ref : fallbackRef
	) as React.MutableRefObject< AutocompleteInstance >;

	// Whether the input holds a query that can show results. Edits the vendor finds by polling fire
	// no `input` event, so `cancelShortSearch` doesn't see them.
	const inputSearchable = () => showAllValues || inputText().length >= Math.max( minLength, 1 );

	// Whether a search is about to open the menu. Clearing the previous results closes it, so until
	// then the vendor handles keys as if nothing were open.
	const isAwaitingResults = () => {
		const search = latestSearch.current;
		return Boolean( search?.isPending && ! search.isDismissed && inputSearchable() );
	};

	// Drops the latest search: it never starts if it is still debounced, and its results are ignored.
	const cancelSearch = useCallback( () => {
		if ( sourceTimer.current ) {
			clearTimeout( sourceTimer.current );
			sourceTimer.current = null;
		}
		latestSearch.current = null;
	}, [] );

	// Without `showAllValues` the vendor doesn't call `source` once the input is cleared or
	// shortened below `minLength`, so the pending search is cancelled here. Only refs change
	// right away: state set from the `input` listener would re-render before the vendor's handler
	// runs (see `handleInputChange`), so the loading state ends a task later.
	const cancelShortSearch = useCallback( () => {
		if ( ! latestSearch.current || inputText().length >= Math.max( minLength, 1 ) ) {
			return;
		}
		cancelSearch();
		setTimeout( () => {
			if ( ! latestSearch.current ) {
				setIsSearching( false );
			}
		}, 0 );
	}, [ cancelSearch, inputText, minLength ] );

	const SelectLabel = () => (
		<Label required={ required } htmlFor={ inputId }>
			{ label }
		</Label>
	);

	const inlineLabel = Boolean( isInline && label );

	const optionLabel = useCallback(
		( option: AutocompleteOption ) => ( getOptionLabel ? getOptionLabel( option ) : option.label ),
		[ getOptionLabel ]
	);

	const getAllOptions = useMemo< AutocompleteOption[] >(
		() => options.flatMap( option => option.options ?? [ option ] ),
		[ options ]
	);

	const getOptionByLabel = useCallback(
		( inputValue: string ) =>
			getAllOptions.find( option => String( optionLabel( option ) ) === String( inputValue ) ),
		[ getAllOptions, optionLabel ]
	);
	/**
	 * Reset the underlying component state to show the selected value
	 */
	const resetInputState = useCallback( () => {
		if ( resetOnBlur && acRef?.current && inputQuery !== selectedValue ) {
			// resets the input field to the selected value or the empty string
			const query = inputQuery && inputQuery !== '' ? selectedValue ?? '' : ''; // selected value should not be null or the component will crash
			acRef.current.setState( { ...acRef.current.state, query } );
			// The pending search was for the text this replaces. Checked a task later: the vendor's own
			// blur handler can still put that text back.
			setTimeout( () => {
				if ( inputText() === query ) {
					cancelSearch();
					setIsSearching( false );
				}
			}, 0 );
		}
	}, [ acRef, cancelSearch, inputText, resetOnBlur, inputQuery, selectedValue ] );
	// sets the internal state variables and calls the onChange callback
	const setAutocompleteState = useCallback(
		( inputValue: string | null ) => {
			setInputQuery( inputValue ?? '' );
			setSelectedValue( inputValue ?? '' );
			onChange( getOptionByLabel( inputValue ?? '' ), inputValue );
			setIsDirty( false );
		},
		[ onChange, getOptionByLabel ]
	);
	// this method gets called when we confirm the selection via click/enter
	const onValueChange = useCallback(
		( inputValue: string | null ) => {
			if ( inputValue ) {
				// Late results would open the menu again over the picked option.
				cancelSearch();
				setIsSearching( false );
				setAutocompleteState( inputValue );
			} else if ( resetOnBlur && inputQuery !== selectedValue ) {
				if ( inputQuery && inputQuery !== '' ) {
					// reset the content to the selected value
					setAutocompleteState( selectedValue );
				} else {
					// reset the content to empty if there's no match
					setAutocompleteState( null );
				}
			}
		},
		[ cancelSearch, setAutocompleteState, resetOnBlur, inputQuery, selectedValue ]
	);

	const handleTypeChange = useCallback(
		( query: string ) => {
			const filteredOptions = options.filter(
				option => String( optionLabel( option ) ).toLowerCase().indexOf( query.toLowerCase() ) >= 0
			);
			if ( allowCustom && filteredOptions.length === 0 ) {
				return [ { label: query, value: query } ];
			}
			return filteredOptions;
		},
		[ allowCustom, optionLabel, options ]
	);

	const handleInputChange = useCallback(
		( query: string ) => {
			// The pending timer lives in a ref because consumers commonly pass an inline
			// `onInputChange`, which rebuilds this callback on every render. A render-scoped
			// timer id would be lost on that rebuild and the debounce would stop coalescing.
			if ( debounceTimeout.current ) {
				clearTimeout( debounceTimeout.current );
				debounceTimeout.current = null;
			}

			// `minLength` has only ever gated the debounced path; the undebounced default
			// reports every edit.
			if ( debounce && query.length && query.length < minLength ) {
				return;
			}

			// Deferred even when `debounce` is 0. This runs from a native `input` listener, and
			// for user-initiated events browsers drain microtasks between listeners: a consumer
			// that sets state here re-renders before the vendor autocomplete's own handler runs,
			// which writes its stale `state.query` back into the controlled input and makes the
			// field uneditable. Script-dispatched events (jsdom) never hit this.
			debounceTimeout.current = setTimeout( () => {
				debounceTimeout.current = null;
				onInputChange?.( query );
			}, debounce );
		},
		[ onInputChange, debounce, minLength ]
	);

	useEffect(
		() => () => {
			if ( debounceTimeout.current ) {
				clearTimeout( debounceTimeout.current );
			}
			cancelSearch();
		},
		[ cancelSearch ]
	);

	// The vendor finds edits that fire no `input` event by polling, and nothing tells us when one
	// clears or shortens the query. So while a search is pending, this checks the query the vendor
	// holds. The input alone isn't enough: the vendor doesn't search again for text that is only
	// gone between two of its polls.
	useEffect( () => {
		if ( ! isSearching || showAllValues ) {
			return;
		}
		const timer = setInterval( () => {
			if ( acRef.current?.state.query.length < Math.max( minLength, 1 ) ) {
				cancelShortSearch();
			}
		}, 100 );

		return () => clearInterval( timer );
	}, [ acRef, cancelShortSearch, isSearching, minLength, showAllValues ] );

	const suggest = useCallback(
		( query: string, populateResults: ( results: unknown[] ) => void ) => {
			let data = options;
			if ( isDirty && autoFilter ) {
				data = handleTypeChange( query );
			}
			populateResults( data?.map( option => optionLabel( option ) ) );
		},
		[ autoFilter, handleTypeChange, isDirty, optionLabel, options ]
	);
	// internal function to save the inputQuery
	const handleSource = ( query: string, populateResults: ( results: unknown[] ) => void ) => {
		// With `showAllValues`, ArrowDown on a closed menu asks for every option with an empty
		// query, whatever the input holds. While a search for the typed text is pending, that
		// request is ignored: the typed search opens the menu with its own results.
		if ( ! query && inputText() && isAwaitingResults() ) {
			return;
		}
		setInputQuery( query );
		setSourceQuery( query );
		const clearResults = () => {
			// The vendor can find an edit by polling while an option has the focus, which would be
			// lost with the option.
			if ( wrapperRef.current?.querySelector( '[role="option"]:focus' ) ) {
				getInput()?.focus();
			}
			populateResults( [] );
		};
		// user function to fetch the results has the precedence
		if ( source ) {
			cancelSearch();
			const search: SourceSearch = { isPending: true, isDismissed: false };
			latestSearch.current = search;
			// Ends this search if it is still the latest, and shows its results unless the input has
			// since been cleared or shortened below `minLength`.
			const endSearch = ( results?: string[] ) => {
				if ( search !== latestSearch.current ) {
					return;
				}
				search.isPending = false;
				setIsSearching( false );
				if ( ! results || ! inputSearchable() ) {
					return;
				}
				if ( search.isDismissed ) {
					// Kept for when the focus returns to the field, as the vendor does with the options
					// of a menu that Escape closes. Its own callback would open the menu.
					acRef.current?.setState( { menuOpen: false, options: results } );
				} else {
					populateResults( results );
				}
			};
			// Ends the search when the source throws or its promise settles, so an early return or a
			// failed request doesn't leave the field loading.
			const runSource = () => {
				let result: unknown;
				try {
					result = source( query, endSearch );
				} catch ( error ) {
					endSearch();
					throw error;
				}
				// Any promise-like result, so one from another realm (an iframe) also ends the search.
				if ( typeof ( result as PromiseLike< unknown > | undefined )?.then === 'function' ) {
					// Not `finally`: its promise rejects again, even when the source handled the error.
					const finish = () => endSearch();
					void Promise.resolve( result ).then( finish, finish );
				}
			};

			// Only reached with `showAllValues`: otherwise the vendor doesn't call `source` below
			// `minLength`. Clearing the options closes the menu; the vendor shows no row here.
			if ( query.length && query.length < minLength ) {
				endSearch();
				clearResults();
				return;
			}

			setIsSearching( true );
			// Replaces the previous query's results with the loading message, so they are neither
			// shown nor picked as this query's. Skipped for the same query, which the vendor asks for
			// again on a click with `showAllValues`, and for the empty one: `showAllValues` opens the
			// menu with it and a callback that focuses the first option, which must exist.
			if ( query.length && query !== sourceQuery ) {
				clearResults();
			}
			if ( ! debounce ) {
				runSource();
				return;
			}
			sourceTimer.current = setTimeout( () => {
				sourceTimer.current = null;
				// Skips a search whose input was since cleared or shortened by a polled edit.
				if ( ! inputSearchable() ) {
					endSearch();
					return;
				}
				runSource();
			}, debounce );
		} else if ( query.length && query.length < minLength ) {
			// Only reached with `showAllValues`, as in the `source` branch.
			clearResults();
		} else {
			suggest( query, populateResults );
		}
	};
	useEffect( () => {
		global.document
			.querySelector( '.autocomplete__input' )
			?.setAttribute( 'aria-activedescendant', '' );
	}, [] );

	useEffect( () => {
		global.document
			.querySelector( '.autocomplete__menu' )
			?.setAttribute( 'aria-label', `${ String( label ) } list` );
	}, [ label ] );

	useEffect( () => {
		const input = global.document.getElementById( inputId );

		if ( ! input || required === undefined ) {
			return;
		}

		input.setAttribute( 'aria-required', String( required ) );
	}, [ inputId, required ] );

	// accessible-autocomplete only calls `source` for a non-empty query (unless `showAllValues`
	// is set), so deleting the last character never reaches the consumer and leaves it holding a
	// stale value. Reading the input directly reports every edit, empty ones included.
	//
	// The lookup goes through the wrapper rather than `getElementById` because `forLabel` has a
	// default: two instances without an explicit id share it, and a document-wide lookup would
	// bind every instance to the first matching input.
	useEffect( () => {
		const input = wrapperRef.current?.querySelector< HTMLInputElement >( 'input' );

		if ( ! input ) {
			return;
		}

		const onInput = () => {
			cancelShortSearch();
			handleInputChange( input.value );
		};

		input.addEventListener( 'input', onInput );

		return () => input.removeEventListener( 'input', onInput );
	}, [ cancelShortSearch, handleInputChange ] );

	useEffect( () => {
		const input = global.document.getElementById( inputId );

		if ( ! input ) {
			return;
		}

		const onKeyDown = ( e: KeyboardEvent ) => {
			// pressed escape, we want to reset the status
			if ( e.keyCode === 27 && resetOnBlur ) {
				resetInputState();
			} else {
				setIsDirty( true );
			}
		};

		input.addEventListener( 'keydown', onKeyDown );

		return () => input.removeEventListener( 'keydown', onKeyDown );
	}, [ inputId, resetOnBlur, setIsDirty, resetInputState ] );

	// For accessibility, we need to add the error message to the aria-describedby attribute
	useEffect( () => {
		const input = global.document.getElementById( inputId );

		if ( input ) {
			const describedBy = [
				ariaDescribedBy,
				`describe-${ inputId }-validation`,
				input.getAttribute( 'aria-describedby' ),
			]
				.filter( Boolean )
				.join( ' ' );

			input.setAttribute(
				'aria-describedby',
				Array.from( new Set( describedBy.split( ' ' ).filter( Boolean ) ) ).join( ' ' )
			);
		}
	}, [ ariaDescribedBy, inputId ] );

	useEffect( () => {
		const input = global.document.getElementById( inputId ) as HTMLInputElement | null;

		if ( ! input ) {
			return;
		}

		const onBlur = () => {
			setInputQuery( input.value );
			resetInputState();
		};

		input.addEventListener( 'blur', onBlur );

		return () => input.removeEventListener( 'blur', onBlur );
	}, [ inputId, resetInputState ] );

	// The vendor only keeps Enter from submitting the form while its own menu is open.
	const handleKeyDown = ( event: React.KeyboardEvent ) => {
		if ( event.key === 'Enter' && isAwaitingResults() ) {
			event.preventDefault();
		} else if ( event.key === 'Escape' && latestSearch.current ) {
			latestSearch.current.isDismissed = true;
		}
	};
	// The vendor shows its menu again when the focus returns to the field.
	const handleFocus = () => {
		if ( latestSearch.current ) {
			latestSearch.current.isDismissed = false;
		}
	};

	const isLoading = loading || isSearching;
	return (
		// eslint-disable-next-line jsx-a11y/no-static-element-interactions -- only handles keys bubbling up from the input inside; the wrapper is not a control
		<div
			ref={ wrapperRef }
			className={ classNames( 'vip-form-autocomplete-component', className ) }
			onKeyDown={ handleKeyDown }
			onFocus={ handleFocus }
		>
			{ label && ! isInline && <SelectLabel /> }

			<div
				sx={ {
					...defaultStyles,
					...( isInline && inlineStyles ),
					...( searchIcon && searchIconStyles ),
					...( allowCustom && allowCustomStyles ),
					...( hasError ? { borderColor: 'input.border.error' } : {} ),
				} }
			>
				<FormSelectContent isInline={ inlineLabel } label={ inlineLabel ? <SelectLabel /> : null }>
					{ searchIcon && <FormSelectSearch /> }

					<Autocomplete
						id={ inputId }
						name={ name }
						aria-describedby={ ariaDescribedBy }
						aria-busy={ isLoading }
						showAllValues={ showAllValues }
						ref={ acRef }
						source={ handleSource }
						defaultValue={ value }
						displayMenu={ displayMenu }
						// The vendor's status announces "Type in N or more characters" below `minLength`,
						// but `showAllValues` lists every option for the empty query.
						minLength={ showAllValues && ! sourceQuery ? 0 : minLength }
						onConfirm={ onValueChange }
						tNoResults={ isLoading ? loadingMessage : noOptionsMessage }
						// The screen reader status otherwise announces "No search results" mid-search.
						tStatusNoResults={ isLoading ? loadingMessage : undefined }
						required={ required }
						dropdownArrow={ showAllValues ? dropdownArrow : () => '' }
						{ ...props }
					/>

					{ isLoading && <FormSelectLoading sx={ { right: showAllValues ? 7 : 3 } } /> }
				</FormSelectContent>
			</div>

			{ hasError && errorMessage && (
				<Validation isValid={ false } describedId={ inputId }>
					{ errorMessage }
				</Validation>
			) }
		</div>
	);
};

FormAutocomplete.displayName = 'FormAutocomplete';

export { FormAutocomplete };
