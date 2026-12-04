# Architecture plan — fixing the 2026-12-04 evaluation

Date: 2026-12-04 · Author: architecture review (Fable model) · Status: accepted by the Owner on 2026-12-04, with two changes: D015 default theme `auto`, D018 React and Vue run in a dev-only Vite fixture

This plan fixes every finding in `docs/reviews/2026-12-04-full-evaluation.md`. Each decision below becomes a decision record (D008–D019) at the start of the milestone that implements it. The architect read the whole source but did not re-run the evaluation's measurements.

## Corrections to the evaluation

1. **P-M2.** `_updateSwatches` already writes cell state only when it changes (`src/pica-pica-picker.js:1547-1579`). A sort really does change almost every rank, and CSS `order` restyles the whole grid. Writing only on change does not help, so the grid representation has to change (D012).
2. **F-X3.** Escape is prevented only when `confirm` is on or the search has text (`:1165-1177`). The defect still stands for the default configuration.
3. **Port.** `tests/server.mjs` already reads `PORT`; only `playwright.config.mjs` hard-codes 4173.
4. **P-M4.** The light-mode rotation cache works for light mode only. In paint mode, `pigment(h)` depends on absolute hue.
5. **React event naming** (README `oncommit`) has never been run. JSX typings are checked against a React 19 type test before they ship.

## Decisions

### D008 · Tooling: tsc via JSDoc, ESLint, knip

- **tsc:** `tsconfig.json` with `allowJs`, `checkJs`, `strict`, `noEmit` and `nodenext`. The source is typed with JSDoc that imports the public types. Vendor files and data tables are excluded.
- **Types stay hand-written.** `scripts/check-api.mjs` uses the TypeScript API to compare the `.d.ts` files with `OPTIONS`, the default strings and the real exports, and CI fails on drift.
- **ESLint:** flat config with `@eslint/js` recommended, `globals`, `eslint-plugin-wc`, `eslint-plugin-playwright` for tests, and `eslint-plugin-no-unsanitized` (only the D012 `html` tag allowed). Project rules:
  - `max-lines` 500, with data and vendor files exempt;
  - no `_member` access except on `this`;
  - `requestAnimationFrame` only inside the frame scheduler;
  - `eqeqeq`.
- **knip:** entry points come from the `exports` map, plus `demo/configurator.js`, `scripts/` and the tests. `src/vendor/` and `dist/` are ignored.
- **Package checks:** `publint` and `@arethetypeswrong/cli` run on the packed tarball.
- **Force:** requirement (the Owner mandated tsc, ESLint and knip); the configuration itself is judgment.
- **Rejected:**
  - generating `.d.ts` from JSDoc: table-driven accessors and event-map overloads do not emit;
  - type-aware typescript-eslint: tsc already checks types;
  - the custom-elements-manifest analyzer: it cannot see table-driven attributes.

### D009 · Module split, every module ≤ 500 lines (lint-enforced)

- **Pure modules, unit-tested in Node:**

| Module                  | Job                                                                                            |
| ----------------------- | ---------------------------------------------------------------------------------------------- |
| `core/options.js`       | options table, attribute parsing, validation                                                   |
| `core/palette-model.js` | normalise, validate, de-duplicate, precompute OKLCH, OKLab and OKHSL, build id and hex indexes |
| `core/swatch-query.js`  | one search predicate, code tiers, similar filter, sort                                         |
| `core/selection.js`     | selection state machine that returns the events to emit                                        |
| `core/color-models.js`  | slider specs and the Lab anchor                                                                |
| `core/names.js`         | colour names                                                                                   |
| `core/strings.js`       | interface text                                                                                 |
| `core/diagnostics.js`   | warnings                                                                                       |
| `util.js`               | `clamp` and the `html` tag                                                                     |

- **DOM:** `view/styles.js`, `view/frames.js`, and one module per region, each with `{update(dirty), destroy()}`: tabs, sliders, swatch panel, grid, hex row, footer.
- **Element:** `pica-pica-picker.js` keeps the lifecycle, the public API and the scheduling.
- **Mixer:**
  - pure: `mixer/geometry.js`, `gamut.js`, `pigments.js`, `image.js`;
  - DOM: `mixer/panel.js`, `icons.js`, `strings.js`.
- `oklabToRgb` moves into `color.js`. Option accessors are defined once on the prototype.
- **Force:** requirement (STANDARDS: a module around 500 lines is split or carries a decision).
- **Rejected:** a decision excusing the size, because the logic would stay browser-only to test; a mixin split, because shared `this` stays untestable.
- **Resolves:** A-M5, T1, P-M5, the `_q` scans, the duplicates, malformed and duplicate palettes.

### D010 · State model: one live value per option, last write wins (0.9.0, breaking)

- **One store:** an attribute and its property write the same store. Removing the attribute or assigning `undefined` restores the default. Nothing is reflected to the host; `touch` and `accent` apply to the internal root.
- **Idempotent setters:** a setter compares with the live state, structurally for arrays.
- **Current values:** `current`, `selectedId`, `palette`, and newly `sort`, `similar`, `tolerance`, `model`, `shape`, `mixMode` and the locks behave like `<input>.value`:
  - an assignment applies immediately;
  - the user may change it later;
  - change events fire only for user actions;
  - a host reverts a commit by assigning the old value.
- **Defaults:** a `default-*` option applies at first connect, and later only while the user has not touched that setting.
- **Configuration options** never reset user state unless the active value became invalid.
- **Identity:**
  - a selection is identified by `(paletteId, id)`;
  - `current = hex` keeps the identity of the live or applied swatch with that hex, otherwise the active palette's match, otherwise a free colour;
  - `selected-id` wins over `current` in the same batch;
  - an unresolved id stays pending.
- **Palettes:** assigning `palettes` always re-normalises and re-resolves. `[]` means no palettes and `null` means the built-ins. `inUse` and `chosen` accept `{id, paletteId}`.
- **Updates:** state changes are synchronous and DOM updates are batched in a microtask. `updateComplete` is added.
- **Force:** judgment (the native form-control precedent).
- **Rejected:**
  - hard-controlled props: a custom element gets no host re-render;
  - a property layer that shadows attributes: today's bug;
  - a `reset()` method.
- **Breaking:** `palette` stops being a lock (use `only`), and `palettes = []` no longer falls back to the built-ins.
- **Resolves:** M1, M4, the stale selection id, in-use marks keyed by id alone, the echoed unknown id, repeated renders, the `accent` nit, and the configurator discarding the committed colour.

### D011 · Versions

- **Order:** 0.7.1 patch, then 0.8.0 (structure, rendering, accessibility, theming; no API break), then 0.9.0 (all breaking API changes), then 1.0.0 with no API change from 0.9, after cross-stitch has migrated onto 0.9.
- **Force:** judgment.
- **Rejected:**
  - going straight to 1.0: it would freeze an API that no consumer has used yet;
  - breaking changes in 0.8: regressions could not be told apart from intended changes.

### D012 · Rendering: persistent shell, region updates, windowed grid (0.8.0)

- **Shell:** built once and kept across DOM moves and `registerMixer`.
  - Regions update from dirty flags in a microtask flush.
  - Panels are created on first visit and then hidden rather than destroyed.
  - An `html` tagged template escapes every interpolation, with `raw()` for icons.
- **Focus:** tabs and model buttons are no longer rebuilt, so focus stays. A rebuilt region restores focus by `data-key`.
- **Frames:** one scheduler per element owns every animation frame, and `disconnectedCallback` cancels them.
- **Grid:** always row-windowed, with one code path.
  - One childless `<button>` per visible cell; marks are pseudo-elements.
  - DOM order is the visual order.
  - Columns come from a `ResizeObserver`; `aria-setsize` and `aria-posinset` are set.
  - The focused cell always stays rendered.
- **Styles:** one shared constructable stylesheet through `adoptedStyleSheets`.
- **Browser floor:** Chrome and Edge 111, Firefox 113, Safari 16.4.
- **Force:** judgment, backed by the measurements: a 556 ms rebuild, a 456 ms sort and 4.6 kB per swatch at 10,000 swatches.
- **Rejected:**
  - lit-html: a runtime dependency;
  - `content-visibility`: node memory and the `order` restyle would remain;
  - windowing above a threshold only: two code paths;
  - `innerHTML` plus focus restore: the rebuild cost stays.
- **Resolves:** M2, P-M1–P-M3, the post-removal frame, arrow-key layout thrash, the per-picker `<style>`, and the focus ring hiding the selection ring.

### D013 · Payload: lazy names, split icons, generated `dist/` (supersedes D001's "no build step")

- **Lazy names:** `xkcd.js` loads by dynamic `import()` at first connect when names are shown.
  - `colorName()` stays synchronous: exact swatch names are returned immediately, and `""` for a nearest name until the table has loaded.
  - `namesReady` and an eager `pica-pica-picker/xkcd` import are added.
- **Icons:** the Mixer icons move to `mixer/icons.js`.
- **Generators:** `scripts/gen-icons.mjs` and `scripts/gen-xkcd.mjs`, with a drift check in CI.
- **Bundle:** `prepack` runs esbuild into `dist/*.min.js`, which is never committed.
  - `exports` keeps pointing at `src`; `unpkg` and `jsdelivr` point at `dist`.
  - CI runs the e2e suite against `dist` with a gzip size budget.
  - The promise becomes "no build step for consumers".
- **Force:** judgment (about 25 unbundled requests after D009).
- **Rejected:** an async `colorName`, which breaks every caller; `exports` pointing at `dist`, which is worse for debugging and tree-shaking; committing `dist`.
- **Resolves:** P-M6, the missing minified build, the missing generators, and the wrong size figure.

### D014 · Mixer: withdraw the public extension point (0.9.0)

- **Withdrawn:** the `Mixer` export and its types are removed. `registerMixer` becomes internal and versioned.
- **Host interface:** the Mixer talks only to a lint-enforced `PickerHost`: `selection`, `option`, `setOption`, `select`, `endDrag`, `frame`, `t`, `emit`, `panelState`.
- **Lifecycle:** registration goes through `whenDefined`, with `mount`, `update`, `suspend` and `destroy` hooks.
- **Strings:** new `mixer_*` keys.
- **Behaviour fixes:**
  - shape and mix-mode buttons no longer select a colour;
  - the corner handles work from the keyboard;
  - the lightness slider reads as a percentage.
- **Performance:**
  - a light-mode raster cache that does not depend on rotation;
  - half resolution while dragging, with no allocation in the inner loop;
  - the gamut table built from `color.js`'s analytic cusp;
  - `CPIG` capped and cleared on `destroy`, with the cap as a calibrated constant.
- **Force:** judgment. Promoting an internal API to public later is free; withdrawing a public one needs a major version.
- **Rejected:** a public panel API; a Worker or WebGL renderer.
- **Resolves:** A-M6, P-M4, the 15 MB cache, the first-open block, the Mixer's text, the "705" readout, the pointer-only corners, and the click that commits a colour.

### D015 · Theming and contrast (0.8.0)

- **Tokens:** every colour is a `--ppp-*` token. The only literals left are the black and white ring drawn over user colours, and a unit test scans the CSS for any others.
- **Presets:** `theme="dark|light|auto"`, default `auto` (Owner, 2026-12-04), following `prefers-color-scheme`. A unit test computes contrast for both presets: 4.5:1 for text, 3:1 for controls. Text on the accent turns dark, or is computed from a custom `accent`.
- **Forced colours:** `forced-color-adjust: none` only on the colour-bearing surfaces. States use system colours and outlines.
- **Narrow widths:** container queries wrap rows. Minimum widths are documented and asserted by an e2e test that checks for overflow.
- **Force:** requirement for contrast and forced colours (WCAG 1.4.3 and 1.4.11); judgment for the rest.
- **Rejected:** `dark` as the default (the Owner chose `auto`; existing dark hosts set `theme="dark"`, noted in the changelog); `light-dark()`, because it is above the browser floor.
- **Resolves:** F-U2–F-U4, the OK button and border contrast, theming docs, the unstated width.

### D016 · Keyboard, Escape and errors (supersedes D006)

- **Tabs:** a roving tablist with arrows, Home and End, manual activation, `aria-controls` and a `tabpanel`. The Sort, Similar and model rows become roving groups. The `<footer>` becomes a `div`.
- **Readouts:**
  - the live count announces a full sentence, debounced;
  - tolerance shows a unit ("±15%");
  - the Sort and Similar rows get text leads.
- **Confirm:** Ctrl/Cmd+Enter, Enter on the selected swatch, and Enter in the hex field all confirm.
- **Escape:** never prevented, except to clear the search text. The `cancel` event keeps its name but no longer bubbles, like the native dialog `cancel` (breaking, 0.9.0).
- **Hex field:** accepts `#abc`. An invalid value sets `aria-invalid`, keeps the typed text and shows a message.
- **Warnings:** one deduplicated `console.warn` for host programming errors, such as an unparsable `current`, an unknown id, wrong types, malformed palettes or unknown enum values. Setters never throw; pure colour functions throw `TypeError`.
- **Missing Mixer:** `only="mixer"` without the add-on shows a visible placeholder.
- **Force:** judgment.
- **Rejected:** renaming the event, because every listener would have to change; automatic tab activation, because it fires `palettechange` on every arrow key.
- **Resolves:** F-X3, the tab stops, the confirm shortcut, the silent failures, the hex field, `rgbToHex([1,2])`, the landmark, the live count, the identical icons.

### D017 · Types

- **Subpaths:** `color.d.ts`, `palettes.d.ts` and `xkcd.d.ts`, from 0.7.1.
- **Strings:** a `PickerStrings` interface with `Partial<PickerStrings>`, which the Mixer augments. The `ch_*` keys are split per channel, and the packed form is still read for one minor version.
- **Corrections:** `ResolvedSwatch` gains `okhsl` and `lab`. `Swatch.name`, `Palette.id` and `Palette.name` become optional. The unused custom-sort `icon` is dropped.
- **Manifest:** `custom-elements.json` is generated at `prepack` from `OPTIONS`, the events, the CSS tokens and the doc comments.
- **React:** a types-only `pica-pica-picker/react` subpath for JSX.
- **Type tests:** `tests/types/*.test-d.ts` with `@ts-expect-error`.
- **Force:** judgment.
- **Rejected:** JSX in `index.d.ts`, because it breaks consumers without React types; `tsd`.

### D018 · Testing

- **Unit:** `node:test` for every pure module, with table tests for the M1 and M4 scenarios and a coverage threshold on `core/`.
- **Fuzz:** seeded and reproducible:
  - round trips per colour model;
  - every sRGB colour counts as in gamut in the Lab view;
  - a nudge and back keeps the identity;
  - the Mixer's light cache gives identical bytes.
- **Lab fix:** state keeps unrounded Lab, with an anchor, which is the M3 fix.
- **Browsers:** Playwright projects for Chromium, Firefox, WebKit and a mobile-WebKit touch subset.
- **Performance:** the wall-clock assertion is replaced by counts (mutations, node budget, flushes). `npm run bench` is informational.
- **Port:** `PORT` is honoured in `playwright.config.mjs`.
- **Helpers:** shared in `tests/helpers/`.
- **Snippets:** the README's first snippet and every configurator preset's generated code run in a blank page. `codeFor` moves to a pure `demo/codegen.js`.
- **CI jobs:** `static` (format, ESLint, tsc, knip, check-api, build, size, publint), `unit`, `e2e` per browser, and `e2e-dist`.
- **Force:** requirement. STANDARDS asks for both test layers, verifying the path production runs, one home per helper, and nothing test-only shipped.
- **Rejected:** Vitest, because D001's reasoning holds; test hooks in `src`. React and Vue run in a dev-only Vite fixture under `tests/frameworks/` (Owner, 2026-12-04).
- **Resolves:** T1, M3, the test minors, F-X1, F-X2, the `confirm="false"` preview, and empty numeric attributes.

### D019 · Docs and repository

- **Changelog and releases:** `CHANGELOG.md` in Keep a Changelog format, back-filled to 0.7.0. A tag-triggered release workflow runs CI, waits for an Environment approval, publishes through npm trusted publishing and creates the GitHub release.
- **Repository files:** CONTRIBUTING, SECURITY, issue forms, a PR template, topics and a screenshot.
- **README:**
  - runnable install snippets;
  - a methods section and a token table with a light recipe;
  - minimum widths and browser support;
  - measured sizes.
- **Migration:** `docs/migrating.md` covers 0.6 to 0.9.
- **Records:** HANDOVER and the decisions, reviews and deploy log stay public, reworded neutrally.
- **Spelling and package:** "color" in the API and docs; `engines` removed.
- **Configurator:**
  - updates the picker in place;
  - escapes attributes and defines `threads`;
  - gains a dark mode and 24 px checkboxes;
  - coalesces the event log and makes it non-live.
- **Force:** judgment; the spelling is a tie-break.
- **Rejected:** changesets or release-please (one maintainer); git-ignoring the records.
- **Resolves:** F-D1, F-D2, the docs and configurator minors.

## Choices reserved for the Owner

1. Every npm publish; `npm deprecate` for `0.0.0-stage`; the trusted-publisher link and Environment reviewer; repository topics.
2. When to declare 1.0, and whether cross-stitch migrating to 0.9 is the gate.
3. "No build step required" for consumers (D013); withdrawing the Mixer extension point (D014); dark stays the default theme and on-accent text turns dark (D015).
4. React and Vue are type-checked but not run (D018). Either soften the README wording or approve a bundler-based fixture.
5. A canonical plain-JS ESLint config and tsconfig in `COMPANY/configs/`, which is a charter edit.
