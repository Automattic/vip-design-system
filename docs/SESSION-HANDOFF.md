# Session handoff — 2026-10-20

Written for whoever picks this up next. Covers where the system stands after the first Figma-driven build pass, the decisions that shaped it (and why, so they aren't silently reverted), what's still open, and the traps that cost real time.

Read `AGENTS.md` first for conventions, `docs/REBUILD-PLAN.md` for the overall plan, `docs/decisions-log.csv` for the decision record. This file is the delta.

Supersedes the 2026-10-15 handoff. Decisions from earlier sessions are repeated below where they still bind.

---

## Current status — 2026-11-23 (read this first)

**Start with `docs/PROJECT-DIRECTION.md`.** It records the plan agreed on 2026-11-23: how progress is shared, where rules live and how they are enforced, the procedure for adding a component, the move to the company Claude Code account, and the order of work. This handoff holds the technical detail behind it.

State at the end of 2026-11-23:

- The branch is in sync with GitHub. The collaborator's Base UI work is merged (`9d611198`), and the Loupe setup is committed (`6a42d9b3`).
- The notice family (Notice, Notice-inline, Banner, Snackbar) is built but **not done**. It is to be rebuilt under the new rules: see the list below.
- Rules that lived only in one agent's personal memory are now in the repo: `AGENTS.md` ("Working from Figma", "CSS traps", button token naming), `docs/FIGMA-WORKFLOW.md`, the `button-foreground.danger` token description, and the decision log.
- Collaboration is human plus agent: Emily and one collaborator, both working through Claude Code. Anything that must bind every contributor goes in `AGENTS.md`.

### Component and technical to-do (from the notice-family review)

The order of work is in `docs/PROJECT-DIRECTION.md`. This list is the detail it draws on.

**A. Architecture — raised in review, highest priority**

1. **The package ships nothing.** `"./css"` points at `dist/css/index.css`, which has never been built. `"./tokens"` points at `dist/tokens/vars.css`, which is absent. `dist/index.js` is 0 bytes. `vite build` has one entry, `src/index.ts`, and it exports nothing. Nothing in v3 can be used by an app. Fix the CSS build, then prove it by installing the packed tarball in a throwaway app and rendering components from the published CSS.
2. **Blocks must use the compositions.** The notice family hand-rolls 8 flex columns plus its action rows; the older blocks (`input`, `option-row`, `radio-box`, `slider`) hand-roll 4 more. How they map:
   - text, body and list → `.stack`
   - actions → `.cluster`
   - container surface → `.box`. Its default padding (`--space-comfortable`) and background (`--color-layer-2`) are exactly the notice's values. Banner fits `.box` worst: full-bleed, no radius, asymmetric padding.
   - icon + text → `.sidebar` is **an open question**. It needs `--sidebar-width`, `--sidebar-content-min: 0` and `flex-grow: 0` to behave like a fixed-size icon. Compare that with plain `flex-shrink: 0` on the icon plus `flex: 1` on the text.
   - Under `.box`, the flag clearance should read `calc(var(--box-padding) + 4px)`.
3. **Decide the markup weight.** A fully composed notice is `class="notice box sidebar"`: a block plus three compositions, written by hand by consumers.
4. **Forced-colours mode.** The notice is drawn only by a fill, a shadow and a pseudo-element flag, and forced-colours mode removes all three. `.box`'s border, with its `currentColor` fallback, would fix this, but Figma specifies no border. This is a design decision.
5. **Process guardrail.** Add an `AGENTS.md` rule: before writing a block, list the compositions and utilities it should use, and only declare layout in the block when no composition provides it. Run `/simplify` or `/code-review` on component diffs before committing.
6. **Stories are showcases, not usage tests.** Notice's `withList` toggles two hardcoded items (Figma has three). Make list content an editable arg.

**B. Emily's call**

7. **Snackbar inverse neutrals.** Surface: Figma `gray.85` vs `color.layer.inverse` = `black`. Body text: Figma `gray.7` vs `color.text.inverse-secondary` = `gray.30`. That token's dark override to `gray.70` measures **2.48:1** in the live DOM and fails AA. The fix is a semantic token change and affects every inverse surface.
8. **Banner action labels.** Figma uses `text.primary`; our ghost button label is gold.
9. **Default variant.** `info` is the default for all four components. `system` may be a more neutral default.
10. **Add a `-banner/*` variable set in Figma.** It would close the hole where Banner's `brand` purpose falls through to the raw semantic token.

**C. Known gaps**

11. **Dismiss control.** Figma has a 38×38 dismiss in all four components. Only `.snackbar__dismiss` exists. `banner.css` documents a `banner__dismiss` class but never defines it. This probably wants to be one shared control.
12. **Five solid icons**: `bxs-error-circle`, `bxs-error`, `bxs-check-circle`, `bxs-info-circle`, `bxs-cog`. Adding them needs `FIGMA_TOKEN` and `npm run icons:sync`. The stories use outline stand-ins until then.
13. **Banner `brand` icon** has not been checked against Figma; it was guessed as `bx-info-circle`.

**D. Not yet verified against Figma**

14. **Dark mode for all four components.** Figma's dark variants have never been opened. This is the largest unknown, and it may change other items on this list.
15. **Banner end inset.** Figma is asymmetric (12px start, about 4px end).
16. **Action button size and variant.** Figma uses 76×38 Button instances; the stories use compact ghost buttons.

**E. Conventions**

17. **`role="status"` vs `role="alert"`.** The stories hardcode `status`. Errors that interrupt the user probably want `alert`. Document a convention.

**F. Infrastructure**

18. ~~`npm run build` deletes `dist/sprite.svg`, and Storybook icons 404 until `npm run build:icons` runs again.~~ Fixed 2026-12-03: the sprite is now built after Vite, so it survives the build and ships in the package.
19. ~~`npm run build:tokens` writes generated files unformatted, which dirties the tree and blocks the pre-commit hook.~~ Fixed 2026-12-03: every token format now runs its output through Prettier before writing.

**Still deferred from earlier:** Select's custom dropdown, Checkbox-list, Radio-list.

---

## Where things stand

Branch `em/system-rebuild-v3`. Check `git status` and the branch log for the
current state before continuing; the section above is the latest summary.

The local commits also include token-driven composition/utility configuration,
the simplified Badge variant generator and semantic aliases, and Storybook's
independent System / Light / Dark controls. These remain intact after the merge.
See `docs/CSS-CONFIGURATION.md` for the current configuration contract.

The Storybook reorganization adds six **Block Styles** pages, all twelve
**Composition Styles** pages, four **Utility Styles**
pages (Flow, Region, Icon, Visually Hidden), and fifteen individual **React
Components** pages replace the combined CSS wrappers page. Controls reuse the
configuration catalogs; CSS examples show HTML and React examples show JSX.
Matching CSS/React pages link to one another. Per-canvas color controls and the
Badge Dark Mode example remain. Story IDs now use these section names, so old
`blocks-*` and `react-css-wrappers` bookmarks need updating.

Badge exposes only `data-badge-variant`. Its component token JSON owns the six
color variants and their semantic aliases; generated rules assign three local
color variables. Fixed layout and the `type-support-label-xs` utility remain in
place. Semantic tokens own palette values, while component tokens may select
different semantic references by theme. There is no additional label token group.

The new Input select chevron applies only to `select.input__field` inside
`.input__control`. Storybook's color-mode selectors keep their native browser UI.

Two upstream issues were fixed locally during merge review:

- **Input story IDs:** each `Input` instance now uses React `useId()`, with its
  helper ID derived from that value. Labels and `aria-describedby` references
  stay within their own instance when multiple canvases render the same state.
- **Toggle RTL:** the thumb now animates `inset-inline-start` instead of a
  physical translation. Checked positioning uses `calc(100% - 1rem - 2px)`,
  preserving the 2px inset in both directions. Browser checks cover LTR and RTL,
  on/off and enabled/disabled states, and reduced-motion behavior.

This session connected the Figma MCP and ported six components from the design file. The token layer is now verified against Figma; the component layer is about half done.

### Built from Figma, with Storybook stories

| Component | Stories                                           | Notes                                     |
| --------- | ------------------------------------------------- | ----------------------------------------- |
| Badge     | Default, AllVariants, SemanticAliases, DarkMode   | 6 variants and aliases, fixed 22px height |
| Button    | Default, Variants, Danger, Icons, Sizes, Disabled | 8 variants × 2 sizes × 4 icon slots       |
| Checkbox  | Default, States, Indeterminate                    |                                           |
| Radio     | Default, States, Group                            |                                           |
| Toggle    | Default, States, Motion                           |                                           |
| Input     | Default, States, Textarea, Select, LabelVariants  | also covers textarea and select           |

### Not built

Select's **custom dropdown**, Checkbox-list, Radio-list. Figma node links are in the conversation history and listed under Open items.

The notice family — **Notice** (`16008:13986`), **Notice-inline** (`16010:14240`), **Banner** (`16014:13850`, usage example `16014:11724`) and **Snackbar** (`16014:8794`) — was built on 2026-10-20. Each is a block plus a variants token set plus a Storybook story. All four use `data-{name}-variant` over five purposes; banner's five are error, warning, info, system, **brand**, the other three are error, warning, **success**, info, system.

### Icons

Sourced from the **Figma icon library**, not `@boxicons/core`. 12 curated icons in `src/icons/`, committed, built into a 6.3 KB sprite (was 1.4 MB for 3,768).

---

## How the Figma workflow works

**Connector:** the Figma MCP connector (42 tools). A second server, `plugin:figma:figma`, may appear needing auth — it is not needed.

**What the MCP can and cannot read.** This cost time to establish:

- `get_metadata` with no node → returns only the "Cover" page. **Page discovery does not work.** You cannot crawl the file.
- `get_metadata` / `get_variable_defs` on a **component set** → works reliably, no selection needed.
- Either on a **large documentation frame** → fails. `get_metadata` truncates at a fixed byte offset; `get_variable_defs` misreports it as "You currently have nothing selected". Neither actually depends on the desktop selection.
- `get_design_context` on a large component set → may exceed 25,000 tokens and truncate. For geometry alone, **prefer `get_metadata`** — it returns frame dimensions for a fraction of the payload. That is how Button-Compact's 32px was confirmed.
- `search_design_system` searches **published org libraries**, not the working file. It returns Badges from `@wordpress/ui` and Parse.ly, not yours.

**So: ask Emily for component-set node links.** She sends them; that is the workflow.

**Variables have no node link.** `get_variable_defs` takes a _node_ and returns the variables that node consumes. Absence from one node is not absence from the file.

### Figma's token conventions

Figma cannot hold a separate component-token collection, so the tier is encoded in the name: **a leading hyphen marks a component token.**

```
color/-badge/red/background      → tokens/component/badge.json   (component)
color/support/system/background  → tokens/semantic/support/      (semantic)
```

Other parallels, all verified by value:

| Figma                        | Code                             |
| ---------------------------- | -------------------------------- |
| `space/micro`, `space/tight` | `--space-micro`, `--space-tight` |
| `space/static/N`             | `--space-N`                      |
| `borderRadius/static/N`      | `--border-radius-N`              |
| `fontSize/static/N`          | `--font-size-N`                  |
| `support/label-xs`           | `.type-support-label-xs`         |

---

## Decisions that need to stick

### Working agreement with Emily

- **Components: Figma wins.** If a component exists in both, the code is out of date. Rebuild to match without asking.
- **Variables: full diff first.** No change to tokens on either side until she has seen a diff.
- Four standing defaults she approved: a Figma component referencing a token that doesn't exist → build the rest, wire the nearest semantic token, list it as blocking in the diff. Figma hardcoding a raw value → use the nearest semantic token and flag it. Figma's design measuring below AA → **build it as designed and report the number**; she decides. Figma silent on focus/keyboard/ARIA/reduced-motion → fill from the system's own patterns and say what was added.

### From this session

**Icons come from Figma, as a committed curated set.** The Figma library is Boxicons **v2**; `@boxicons/core` is a later generation. Names diverge — v2's `bx-right-arrow-alt` is v3's `bx-arrow-right`, v2's `bx-error` is v3's `bx-alert-triangle`. A name that does not resolve renders an **invisible box that measures 16×16 and draws nothing**. Adding an icon: name + node id into `src/icons/manifest.json`, `npm run icons:sync`, commit the SVG. Both the build and the sync fail loudly on an unresolved name.

**Figma exports carry three things that must be stripped** — a background `<rect>` the size of the frame, hardcoded fills that defeat `currentColor`, and `preserveAspectRatio="none"` which stretches the glyph to any non-square box. `scripts/clean-icon-svg.mjs` does this.

**Do not crop the Figma icons.** The old `2 2 20 20` crop existed to recover the design grid from the _package's_ canvas. These masters are drawn on 24×24 with their own padding; cropping would scale every glyph 20% beyond what Figma shows.

**Both numeric scales gained a zero step** so their indices match Figma. `--space-N` and `--border-radius-N` are each shifted one from where they were. `.p-3` was 8px and is now 6px — a breaking change to the utility class API.

**The semantic space scale is load-bearing.** Blocks and compositions use `--space-micro` / `--space-close` etc., not `--space-N`. Figma is built on these names. This is also what made the zero-step renumbering safe: components were insulated and nothing moved.

**`button-foreground.danger` is red.40 in dark, not Figma's red.45.** Measured, red.45 fails AA on layer-2 (4.16). Deliberate deviation; do not "correct" it back.

**Toggle's thumb slides; Figma's does not.** Figma draws the thumb at `cx=10` in all four variants and the indicator on the right in all four. Built literally that is a switch whose position says nothing about its state. Read as an authoring slip — had the thumb moved for "on", the indicator would have had to move too. Everything else is Figma's.

**Radio is 17×17 where checkbox is 16×16.** That is what the file specifies. Reproduced as drawn; may be a stroke-alignment artifact. Worth a look if the two ever sit together.

### From earlier sessions — still live

**`.stack` uses `gap`, not the owl selector.** The owl form resolves the property against the _child_, so a nested stack silently overrode its parent. Measured: a 3-level nest wanting 64/24/12px produced 24/12/12.

**`.flow` keeps the owl deliberately** — it establishes no flex context, so children keep normal block behaviour. `data-flow-space="N"` sets the property on `> *`, never on the container. Setting `--flow-space` on a nested `.flow` reintroduces the bug.

**Alignment knobs are named for logical axes.** `justify-content` and `align-items` map to _perpendicular_ physical axes depending on `flex-direction`; `.stack` is the inversion of `.cluster`/`.sidebar`.

**`.icon` is `1cap`** — an em-sized icon stands 42% taller than the capitals beside it. Buttons override to a fixed 16px via the `--icon-size` hook, because Figma specifies 16px there.

**Composition vs utility:** a composition combines several properties into one pattern; if it does a single job, it's a utility.

---

## Traps that cost time

**A dangling custom property silently deletes the whole declaration.** `var(--undefined)` with no fallback makes the declaration invalid at computed-value time — the entire shorthand is discarded, not just the colour. `border: 1px solid var(--undefined)` resets `border-style` to `none` and **no border renders**. No error, no warning. This shipped three times: two in `global.css` from Phase 4, and one I introduced by renaming `support.*.symbol` to `.text`.

**After any token rename, diff every `var()` against what the generated CSS defines.** This is now in `AGENTS.md`. It is the only thing that catches the above.

**A `background-image` data URI cannot reference a custom property.** Its fill is baked in. This left `--checkbox-foreground`, `--radio-foreground`, `--toggle-icon` and their disabled pairs defined but **read by nothing** — the marks were a hardcoded `#FBFBFB` where the token said `#ffffff`, and disabled marks did not change colour at all. Fixed by masking a `::before` and filling it with the token. The mask cannot go on the input itself: it would clip the box and border away along with everything outside the mark.

**Component tokens do not resolve outside their block.** `--input-border` is defined on `.input`, so on a bare `<input>` it is empty. Global element styles must use semantic tokens. See the table in `AGENTS.md`.

**A hidden Browser pane reports a 0×0 viewport.** `html`/`body` compute to `width: 0`, so the reset's `svg { max-width: 100% }` collapses **every icon to zero width** while keeping its correct `1cap` height. This looks exactly like a design-system bug. Size the viewport before trusting any measurement — not just screenshots.

**`document.hasFocus()` must be true or any `:focus` test is meaningless.** An unfocused document matches no `:focus` rule. Click the page first via the `computer` tool, then Tab — a programmatic `.focus()` does not reliably trigger `:focus-visible`.

**`npm run build:tokens` formats its own output** (since 2026-12-03). A separate Prettier pass is no longer needed; if a build leaves generated files changed, the tokens really changed.

**Prettier has no parser for `.svg` or `.csv`.** `prettier --check .` skips them when globbing a directory, but errors if you name them explicitly. Edit `docs/decisions-log.csv` with a CSV writer, never `sed`.

**Unlayered CSS beats every `@layer`**, and utilities beat blocks. A block cannot override a utility by specificity — that is why `.icon` needed the `--icon-size` custom-property hook rather than a `.button .icon` rule.

**The browser pane is Chromium.** Anything Safari-specific is inference.

---

## Open items

### Needs a decision

**Select's custom dropdown.** The native `<select>`'s open panel is drawn by the OS and cannot be styled, so it will never match Figma. Matching it means a custom listbox — the **first component in this system needing JavaScript**, alongside the generated CSS wrappers in `src/components/`. `REBUILD-PLAN` anticipates this ("Base UI where they earn their keep"). What is given up: the OS picker on mobile, no-JS operation, and ARIA that every assistive technology already understands. Figma nodes: Select-dropdown `15794:4246`, `.dropdown` `15793:3306`, `.item-core` `15793:3293`, `.list-item` `15793:3300`, `.select-dropdown-item` `15794:3387`. Emily's screenshot shows a **separator between option groups** — confirm whether that is `<optgroup>`-shaped.

**The snackbar's inverse neutrals disagree with Figma in two places, and one of them fails AA.** This is the live variables diff and needs Emily's call:

| slot      | Figma     | code today                                 |                 |
| --------- | --------- | ------------------------------------------ | --------------- |
| surface   | `gray.85` | `color.layer.inverse` = `black`            | one step darker |
| body text | `gray.7`  | `color.text.inverse-secondary` = `gray.30` | see below       |

`color.text.inverse-secondary` carries a dark-mode override to `gray.70` that assumes an inverse surface flips to light. `color.layer.inverse` does not flip — it goes to `gray.100` — so in dark mode the pair measures **2.48:1** in the live DOM against the 4.5:1 minimum. Light mode is fine at 8.15:1. Figma sidesteps it by fixing the snackbar's text at `gray.7` in both themes. The defect is in the semantic token and reaches every inverse surface, so it is flagged rather than patched inside `snackbar.css`. Proposed fix: drop or re-point the `dark` extension on `color.text.inverse-secondary`.

Everything else in all four components matched exactly — every `-notice/*`, `-notice-inline/*` and `-snackbar/*` colour in Figma resolves onto an existing semantic token, including all five snackbar accents landing precisely on `color.support.*.inverse`.

**The notice family needs five solid icons that the curated set does not have.** Figma uses the solid Boxicons variants: `bxs-error-circle` (error), `bxs-error` (warning), `bxs-check-circle` (success), `bxs-info-circle` (info), `bxs-cog` (system). All five exist in the Figma Icons library. The stories currently use the outline stand-ins — `bx-error-circle`, `bx-error`, `bx-check`, `bx-info-circle`, `bx-cog` — and `bx-check` is the weakest of them, a bare tick where Figma draws a filled circle. Adding them needs `FIGMA_TOKEN` set so `npm run icons:sync` can resolve their library node ids; the component keys are known but the manifest stores node ids.

**Banner's action labels differ from ours.** Figma draws them as a ghost button with a `color/text/primary` label; our ghost button's foreground is gold. Visible in the Banner story.

**`button-foreground.danger` light mode is below AA** — red.55 measures 4.35 on layer-1 and 3.99 on layer-3. red.60 clears every light surface. Left as specified.

**`accent` icons are below 3:1 in light mode** on every support set but error; warning lowest at **2.04**. Defensible if the icon is decorative and the text carries the meaning.

**Sticker dark mode** — grey variant measures **1.16:1**. 18 tokens are flat primitive references with no `light-dark()`. Untouched for several sessions.

**No semantic radius above `expressive`.** Tag, sticker and slider reach for `--border-radius-6` (40px) directly for pill shapes; Toggle now uses a fixed `50vh` track radius. Figma's radius scale stops at `static/4` (16px), so neither side names a pill radius.

### Not yet diffed

`shadow/medium` on the dropdown, against `tokens/semantic/shadow.json`. Toggle's thumb shadow (dy 1, blur 3, 8%) is none of the three and sits in the block.

Notice's `Low` **is** diffed and matches: Figma's two drop shadows (`#00000026` 0/1/1 and `#0000000d` 0/1/5) are `shadow.1`, i.e. `--shadow-low`, exactly.

### Infrastructure

**The library build emits nothing.** `dist/index.js` is 0 kB and no `dist/css/` is produced, so the `"./css"` export points at a file the build never writes. `src/index.ts` exports nothing.

**`.claude/launch.json` is tracked in the merged branch.** `scripts/preview-server.mjs` is committed and `npm run preview` works without the launch configuration.

**`npm run icons:sync` needs `FIGMA_TOKEN`.** The initial icons were fetched through the MCP, which needs no token but cannot be scripted. The script fails with setup instructions.

**ESLint warns** that TypeScript 5.9.3 exceeds `@typescript-eslint`'s supported range. Passing, but noisy.

---

## Running things

```bash
npm install
npm run build:icons   # builds the sprite from src/icons/; required before the preview
npm run build:tokens  # then format the generated output, see traps above
npm run preview       # static server on 8420, serves the repo root
npm run dev           # Storybook on 6006
npm run icons:sync    # refresh icons from Figma; needs FIGMA_TOKEN
npm run format:check  # plus lint and check-types — all three are pre-commit hooks
```

Preview: `http://localhost:8420/docs/component-preview-v2.html`. Storybook: `http://localhost:6006`.
