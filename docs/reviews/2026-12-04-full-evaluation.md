# Full evaluation — pica-pica-picker 0.7.0

Date: 2026-12-04 · Reviewed: commit e62a80c and the npm tarball `pica-pica-picker@0.7.0`

Three independent reviewers (Fable model) each formed a view before reading the earlier review (`docs/reviews/2026-12-03-code-review.md`):

1. Architecture and code quality.
2. User UX, developer experience and documentation.
3. Memory, CPU and payload, measured.

Everything ran in headless Chromium on Windows, using probes, screenshots and CDP measurements kept outside the repo. Each finding below was reproduced by running something unless it is marked _(reading)_. Three were re-checked by hand: F-D1, M1 and the `threads` snippet.

Not covered: Firefox, Safari/WebKit, real screen readers, real phones, and running React or Vue.

## Grades

| Area                 | Grade | In one line                                                                                                                                          |
| -------------------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Architecture         | C+    | Sound colour module, options table and render/update split. A 1,690-line element, all-or-nothing re-render, no rule for controlled vs initial state. |
| Code quality         | B-    | Readable, consistently escaped, well commented. Several real behaviour bugs.                                                                         |
| Tests                | C+    | Behaviour-focused e2e suite. Unit tests cover only colour math; Chromium only; types not checked in CI.                                              |
| Typing               | B-    | Compiles strict, exact event map. Subpath types wrong, a few runtime mismatches.                                                                     |
| End-user UX          | B-    | Polished and dense, mostly keyboard-operable. Focus loss, blank in forced colours, broken light theme and narrow touch layout.                       |
| Developer experience | C+    | Consistent API, typed events. README's first snippet and the configurator's code fail when pasted into a plain page; silent failures.                |
| Documentation        | C+    | Thorough README, careful licensing. npm page says "not on npm"; no changelog, contributing guide, screenshot or browser support.                     |
| Memory               | B     | No leak in 14 loops, 0 detached nodes. About 4.6 kB per swatch; one Mixer cache grows to 15 MB.                                                      |
| CPU                  | C     | Fine at default palettes and up to about 1,000 swatches. Sort and re-render scale linearly; Mixer ring drag 5–10 fps on a slow CPU.                  |
| Payload              | B-    | 37.5 kB gzip core in 6 unminified requests. 43% of minified bytes is an eager name table and icons.                                                  |

## Well done

- **Colour math:** `src/color.js` is pure. A fuzz over 20,000 colours showed no HSV round-trip failures and a worst OKHSL error under one 8-bit level.
- **Escaping:** every palette name, code and string is escaped before `innerHTML`; a hostile Mixer label rendered as text.
- **Lifecycle:** pre-upgrade properties, init-once on reconnect, the live set for a late Mixer, and the SSR import guard all work.
- **Memory:** no leak in 14 create/remove, move, palette-swap and mixer loops (10–53 bytes per cycle after warm-up); no listeners on `document` or `window`; listener count is constant in palette size.
- **Events:** all 12 events and detail shapes match `index.d.ts`. They bubble and are composed.
- **Package:** dark-theme contrast is good (text 11.96:1). The `exports` map keeps the surface to four entry points, and the `files` whitelist is clean.

## Ranked findings

No critical findings: nothing loses data, crashes the default setup or is a security hole. Where two reviewers found the same thing, it appears once.

### Major

| #    | Finding                                                                                                                                                                                                                                                                                                                                      | Where                                                  |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| F-D1 | The README inside the published 0.7.0 tarball, shown on npmjs.com, says "The package is not on the npm registry". Needs a 0.7.1 publish.                                                                                                                                                                                                     | README (tarball copy)                                  |
| F-X1 | README "Basic use" and every configurator snippet fail in a plain HTML page: bare specifier `pica-pica-picker` with no import map. The README also uses an undefined `brush`.                                                                                                                                                                | README; `demo/configurator.js` `codeFor()`             |
| F-X2 | Configurator code: the "640 numbered threads" preset emits `picker.palettes = [threads]` with `threads` undefined. Attribute values are not escaped (`heading="A "quoted""`).                                                                                                                                                                | `demo/configurator.js:531`                             |
| M1   | Writing the committed hex back into `current` erases the swatch identity. This is the README's own React and Vue pattern: the highlight disappears, and of two swatches with one hex the wrong one is shown. The default `current` matching a swatch also shows no selection.                                                                | `src/pica-pica-picker.js:352-361`                      |
| M2   | Every structural re-render (tab, colour-model button) drops keyboard focus to `<body>`.                                                                                                                                                                                                                                                      | `_render()` `:920`, `:1093-1114`                       |
| M3   | The Lab view shows "Out of gamut · clamped" for ordinary sRGB colours (`#0000FF`, Navy, five PICO-8 swatches; 2.2% of random colours), because rounded Lab is gamut-tested. A slider nudge and back changes `#000080` to `#010081`.                                                                                                          | `src/color.js:128-129`; `:1231`, `:1362`               |
| M4   | No rule for controlled vs initial state. Re-setting the same `selectedId` is ignored, so a host cannot revert. An equal `sortOptions` array resets the user's sort, which a framework re-render triggers. A property once set permanently shadows its attribute, which the Mixer itself triggers. `current` plus `selected-id` drops the id. | `:708`, `:563-564`, `:481-485`; `src/mixer.js:532-552` |
| F-U2 | Forced-colours (Windows High Contrast) mode renders the swatch grid and colour field blank: there is no `forced-color-adjust`.                                                                                                                                                                                                               | STYLE `:188-266`                                       |
| F-U3 | Light themes are unreadable. Hard-coded `#C9C9D1` button text and `#fff` on the selected tab ignore `--ppp-*`, giving 1.37:1 contrast with the configurator's own light preset.                                                                                                                                                              | `:206`, `:213`                                         |
| F-U4 | Touch mode overflows at the README's 300 px width: tab, count and clear button spill out, and readouts are clipped. The configurator shows this state on phones.                                                                                                                                                                             | STYLE; `demo/configurator.js`                          |
| F-X3 | Inside a modal `<dialog>`, Escape never closes the dialog while focus is in the picker (`preventDefault` on every Escape), and the dialog's `cancel` listener fires spuriously. README line 131 and D006 describe a different effect.                                                                                                        | `:1164-1182`; D006                                     |
| A-M5 | `src/pica-pica-picker.js` is 1,690 lines and `src/mixer.js` 697, with no decision explaining it. Pure logic (palette normalisation, matching, sorting, option parsing) can only be tested through a browser.                                                                                                                                 | whole file                                             |
| A-M6 | `registerMixer` is public, but a mixer works only through private members (`_s`, `_select`, `_emit`…). `mixer.d.ts` exports `Mixer` "for advanced use". Any refactor breaks such users.                                                                                                                                                      | `src/mixer.js`; `:928`                                 |
| P-M1 | Five DOM nodes per swatch, all always present: 4.6 kB per swatch, 46–54 MB at 10,000. A one-node prototype cut memory 39% and mount time from 275 to 172 ms.                                                                                                                                                                                 | `_ensureGrid` `:1482`                                  |
| P-M2 | Sort and filter rewrite `style.order` and `hidden` on every cell: 51 ms at 1,000 swatches, 456 ms at 10,000 (253 ms of it style recalculation), 3.7 s at 10,000 on a 4× slower CPU.                                                                                                                                                          | `:1539-1548`                                           |
| P-M3 | Any option change, DOM move or `registerMixer()` rebuilds the whole shadow tree: 61 ms at 1,000, 556 ms at 10,000. Nine property sets on a 3,000-swatch picker took 7 renders and 697 ms.                                                                                                                                                    | `:920`, called from `:289/388/415/497/578`             |
| P-M4 | Mixer ring and corner drags recompute the whole image in both light and paint modes: 13–38 ms per move, 66–190 ms at 4×. A light-mode prototype keeping the cache while rotating cut image time from 17.5 to 3.7 ms with identical output.                                                                                                   | `src/mixer.js:584-627`                                 |
| P-M5 | `nameSource="palettes"` converts every swatch to OKLab on each pointer move. Precomputing it cut the cost from 10.9 to 1.1 ms at 10,000 swatches.                                                                                                                                                                                            | `:453-455`                                             |
| P-M6 | `xkcd.js` (8 kB gzip) and 12 Mixer-only icons ship in the core graph. Lazy-loading them takes the core from 37.5 to about 27 kB gzip (estimate).                                                                                                                                                                                             | `:20`; `src/icons.js`                                  |
| F-D2 | Missing open-source basics: CHANGELOG, GitHub release, CONTRIBUTING, issue templates, repository topics, a README screenshot, and a browser-support statement.                                                                                                                                                                               | repo                                                   |
| T1   | The unit layer is 9 colour tests and 1 SSR test. Options, palettes, search, sort, similar and mixer geometry have no direct tests. A seeded colour fuzz would have caught M3.                                                                                                                                                                | `tests/unit/`                                          |

### Minor

**Code behaviour**

- Malformed palettes (`[null]`, `swatches: "nope"`) throw raw TypeErrors and leave the picker broken. Duplicate palette ids give two selected tabs.
- A queued colour-field drag frame fires after removal, emitting `preview #000000`. Its rAF is closure-local, so `disconnectedCallback` misses it.
- With `confirm="false"`, a discrete pick fires only `commit`, not `preview`, contrary to the docs.
- The selection id goes stale after `palettes` is replaced.
- In-use marks are keyed by id alone (`#000000` is marked in Basic and PICO-8).
- Empty numeric attributes read as 0 (`grey-chroma=""`).
- Silent failures with no `console.warn`:
  - `current = "red"`;
  - an unknown `selectedId`, which the getter still echoes;
  - `sortOptions` given as a string property;
  - an unknown `only` or `in-use-mode`;
  - `only="mixer"` without the add-on;
  - `palettes = []`, which reverts to the built-ins.
- The hex field ignores `#abc`, gives no invalid state, and silently reverts.
- In the Mixer, clicking a shape or mix-mode button commits a new colour.

**Accessibility and UX**

- OK and pressed buttons are white on `#4C8DFF`, 3.20:1, below AA. Control borders are 1.3–1.5:1.
- Tabs are separate tab stops with no arrow keys, `aria-controls` or `tabpanel`; there are 14 tab stops before the grid.
- The Sort and Similar rows use identical icons, told apart only by tooltips, which touch screens don't show.
- There is no keyboard shortcut to confirm (Enter in hex, search or a swatch).
- The focus ring hides the selection ring.
- Screen reader:
  - the live count reads only "48/48";
  - the Mixer lightness slider says "705" while the screen shows 61%;
  - Mixer corner handles are pointer-only;
  - the shadow `<footer>` becomes a landmark.
- Mixer text bypasses `strings`, so it cannot be translated.
- The first Mixer open blocks for 120–145 ms (746 ms at 4×) building the gamut table.

**Configurator**

- Changing any option discards the committed colour.
- An invalid "Current color" gets no message.
- The event log is `aria-live` with a line per drag step.
- The page has no dark mode.
- Phone checkboxes are 13 px.

**Types**

- `./color` and `./palettes` point their types at the whole `index.d.ts`, so `import { PicaPicaPicker } from "pica-pica-picker/color"` type-checks but fails at runtime.
- `strings` accepts misspelled keys.
- `ResolvedSwatch` lacks `okhsl`.
- `Swatch.name` and `Palette.id` are required in the types but optional at runtime.
- The README's React example fails in TSX (no `JSX.IntrinsicElements` entry).
- There is no `custom-elements.json`.

**Performance**

- `_q()` and the `.c-sel`/`.c-cur` lookups scan the whole shadow tree. Caching them took click script at 10,000 swatches from 17.7 to 6.5 ms.
- Arrow keys force layout (`offsetTop` loop, `:1624`).
- The `CPIG` paint cache holds up to 15.3 MB for the life of the page.
- One `<style>` per picker; a shared stylesheet saves about 13% mount time at 50 pickers.
- No minified single-file build is published (31.6 kB gzip, one request).

**Docs**

- `commit()`, `cancel()`, `selected`, `colorName()` and `registerMixer()` have no methods section.
- Theming is one line of variable names with no defaults or light recipe.
- No required width is stated.
- The README's "~25 KB" for the Mixer is wrong: it is 42 KB raw, 15.7 KB gzip.
- HANDOVER and the decisions use internal language ("the Owner", "G-001") and link to git-ignored files.
- The stray `0.0.0-stage` version on npm should be deprecated.
- Spelling mixes "color" and "colour".

**Tests**

- Chromium only, although the README names Capacitor, which runs WebKit on iOS.
- The performance test asserts wall-clock time.
- The port is hard-coded.

### Nits

- `similarTest` is listed twice in `UPGRADE_PROPS`.
- Option accessors are defined per instance.
- The custom-sort `icon` is carried through but never rendered.
- Duplicated code: `clamp` ×3, `oklabToRgb` in `mixer.js`, and two search predicates.
- `rgbToHex([1,2])` returns `"#0102"`.
- The `ch_*` strings are pipe-packed.
- `accent` removes the host's inline `--ppp-accent`.
- No generator for `xkcd.js` or `icons.js` is in the repo.
- `engines.node` is set on a browser component.
- `±15` tolerance has no unit.

## Corrections to the 2026-12-03 review

- **"`disconnectedCallback` cancels pending frames and drags"** is only partly true: the colour-field drag frame still fires.
- **"Custom sort `icon` type added" and "per-entry `types`"** are not true. There is no `icon` in `index.d.ts`, and the subpaths reuse the whole file.
- **D006 and the `cancel`/`<dialog>` note** are wrong in Chromium: the dialog does not close. The real defects are the swallowed Escape and the spurious dialog listener call.
- **"Paint mode about 95 ms per frame"** matches a 4× throttled CPU, not this machine (14–29 ms). Light mode costs the same.
- **What it missed:** most of the majors above, especially the focus loss, forced colours, light theme, the Lab gamut warning, `current` write-back, and the stale npm README.

## Suggested order of work

1. **0.7.1 patch (small, user-visible):**
   - F-D1 (republish the README);
   - README and configurator snippets: import map or CDN, `threads`, attribute escaping;
   - M1 `current` write-back;
   - M3 the Lab gamut warning;
   - `preview` with `confirm="false"`;
   - empty numeric attributes;
   - `#abc` in the hex field;
   - the post-removal drag frame;
   - malformed-palette errors;
   - subpath `.d.ts` files.
2. **Accessibility and theming:** focus restore (M2); forced colours; `--ppp-*` for all text colours with a light preset; OK contrast; the touch minimum width; a tab pattern; Escape inside `<dialog>` (revisit D006).
3. **Performance:**
   - write cell `order`/`hidden` only on change;
   - one node per cell, with marks only where needed;
   - batch renders in a microtask and keep the tree across moves;
   - precompute swatch Lab;
   - the light-mode ring cache and a half-resolution paint drag;
   - lazy `xkcd.js` and Mixer icons;
   - `content-visibility` or virtualisation for large palettes.
4. **API before 1.0:** decide controlled vs initial per option (M4), and give the Mixer a public host interface or withdraw the export (A-M6).
5. **Structure and tests:**
   - split the element into options, palette model, matching/sorting and styles, with unit tests;
   - `tsc` in CI;
   - Firefox and WebKit in Playwright.
6. **Open-source hygiene:** CHANGELOG and GitHub releases, CONTRIBUTING, topics, a README screenshot, a methods and theming section, a browser-support statement, `npm deprecate` for `0.0.0-stage`, and trusted publishing.
