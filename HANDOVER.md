# Handover — pica-pica-picker

Last revised: 2026-12-04 at 301fd11

## What it is

`<pica-pica-picker>`, a dependency-free color picker web component for pixel-art and craft tools, with an optional Mixer add-on. It is published on npm as `pica-pica-picker` (D007) and on GitHub at github.com/yunniko/pica-pica-picker (MIT). A configurator page runs on GitHub Pages at https://yunniko.github.io/pica-pica-picker/. Versions before 0.6.0 exist on npm under the name pixel-color-picker (D002).

## Architecture

The source is plain ES modules in four layers; a module only imports from its own layer or a lower one (D009).

- **Colour math**: `src/color.js`, pure functions (OKLab/OKLCH, Okhsl, CIELAB D65, CMYK, HSV), published as `pica-pica-picker/color`. `src/xkcd.js`, `src/icons.js` and `src/palettes.js` are data tables.
- **`src/core/`**: everything the picker decides without a DOM. `options.js` holds the `OPTIONS` table (name → attribute, type bool/str/num/list/json, default) and attribute parsing; `palette-model.js` normalises palettes and caches them; `swatch-query.js` does search, similar and sort; `selection.js`, `color-models.js` (slider specs and the Lab flag), `names.js`, `strings.js`, `contrast.js` (WCAG contrast, text colour on a background) and `diagnostics.js` (the one console-warning helper) cover the rest. All of it runs under node and is unit-tested there.
- **`src/view/`**: drawing and input, built as a persistent shell (D012). `shell.js` builds the root once and divides it into regions (head, tabs, the three panels, the hex row, the footer); `regions.js` gives each region its markup, a signature of the options it depends on and an optional `mount` hook that wires a fresh copy (the grid, the palette strip's wheel, the Mixer); `syncShell` adds the strings version to every signature and rebuilds only a region whose signature changed, returning focus to the twin of the focused control. Values (colours, readouts, marks, ARIA state) are written in place by `controls.js`, `values.js` and `swatches.js`, never by rebuilding. `grid.js` is the windowed swatch grid: only the rows in view have a cell, cells are pooled and absolutely placed, and their marks are pseudo-elements, so the node count does not grow with the palette. `layout.js` reads which panel, model and palette show. `keys.js` holds the keyboard (confirm shortcuts, Escape, the colour field, the grid, roving `[data-rove]` groups). All markup goes through the `html` tag and `setHtml` in `html.js`, which escape every value that is not already markup. `styles.js` holds the stylesheet and the dark and light token sets (D015); `theme.js` writes a host accent and its readable `--ppp-on-accent`. Every view module and the Mixer reach the element through a `PickerContext` (`src/view/context.js`), never through its underscore members. `frames.js` is the one place animation frames are requested: pointer input is applied once per frame, a release flushes and a disconnect cancels. `option-store.js` keeps option values, caches parsed attributes and reflects `touch` and `theme`.
- **The element**: `src/pica-pica-picker.js` keeps the lifecycle, the public API and the selection, and defines one accessor per `OPTIONS` entry. Properties set before upgrade are applied on first connect; initialisation runs once, so moving the element keeps its state. `src/index.js` re-exports it with the palettes and colour math.
- **Mixer add-on**: `src/mixer.js` imports the element and registers `src/mixer/panel.js` through `registerMixer`; connected pickers re-render. `panel.js` builds the Mixer once per mount and updates it in place; `input.js` wires its pointer and keyboard input, `strings.js` holds its `mixer_*` defaults (overridable through `strings`) and `styles.js` its adopted stylesheet. The pure parts are `gamut.js`, `geometry.js`, `pigments.js` (spectral paint mixing with the vendored `src/vendor/spectral.js`, typed by `src/vendor/spectral.d.ts`, with a bounded cache) and `image.js`. The Mixer is destroyed when its panel is rebuilt or the picker disconnects.
- Types are hand-written, one file per published subpath: `index.d.ts` (component; re-exports the other two), `color.d.ts`, `palettes.d.ts` and `mixer.d.ts`, mapped in the `exports` field of `package.json`. The source carries JSDoc types checked by `tsc` (`tsconfig.json`, `checkJs`).
- `demo/index.html` + `demo/configurator.js` + `demo/configurator.css`: a `GROUPS` schema of form fields; each change rebuilds the picker and the generated code; settings live in the URL hash as a diff from defaults. It imports `../src/`, so the published site runs main. `demo/examples.html` is the original demo. The header picture is `demo/img/magpie.jpg` (Gemini-generated, outside the MIT licence, `THIRD_PARTY_NOTICES.md`).
- Tests (D018): `tests/unit/` (node:test: colour math, `core/`, SSR import, and seeded fuzz with `tests/unit/seeded.mjs`; replay a failure with `FUZZ_SEED`); `tests/types/` (compile-only: each subpath resolves to its declarations); `tests/*.spec.mjs` (Playwright in Chromium, Firefox and WebKit), served by `tests/server.mjs` with `tests/fixture.html` and `tests/blank.html`. Shared fixtures live in `tests/helpers/`: `test.mjs` fails any test whose page threw, and `picker.mjs` mounts pickers and reads events.
- Known weaknesses are listed in `docs/reviews/2026-12-03-code-review.md`.

## Rules in force

- No runtime dependencies and no build step: the package's promise in README (D001).
- `src/vendor/`, `src/xkcd.js` and `src/icons.js` are excluded from Prettier: vendored or generated data kept byte-for-byte (`.prettierignore`).
- An API change updates the matching `.d.ts` file; `scripts/check-api.mjs` fails when the exports or the element's members differ from the declarations (D008).
- Every colour in the stylesheets comes from a `--ppp-*` token except `#fff`/`#000` in the Mixer's overlay; forced-colors mode must keep colour surfaces real (D015; tested in `tests/a11y-theme.spec.mjs` and `tests/unit/mixer.test.mjs`).
- Performance is tested by counts, not wall-clock: a node budget and mutation counts at 10,000 swatches (D018, `tests/picker.spec.mjs`).
- Source modules stay at 500 lines or fewer, view modules use `PickerContext` instead of underscore members, and only `src/view/frames.js` requests animation frames: `eslint.config.js` enforces all three (D008, D009).
- The CDN version in the README and in `demo/configurator.js` equals `package.json`'s version (enforced by `tests/snippets.spec.mjs`), so a release bumps all three.
- `GOALS.md` and `docs/goals-archive.md` stay out of the repo (`.gitignore`): the repo is public and they hold the Owner's private working notes.
- An npm release uploaded with a token is staged until the Owner approves it on npmjs.com with their own two-factor check (D007).

## Operations

- Check: `npm run check` (Prettier, ESLint, `tsc`, knip, API drift, and `scripts/check-package.mjs`, which runs publint and attw on the packed tarball). Test: `npm test` (the checks, unit, types, then e2e in Chromium); `npm run test:e2e:all` runs Chromium, Firefox and WebKit one after another (`npx playwright install firefox webkit` once). CI runs the checks and one e2e job per engine: `.github/workflows/ci.yml`. Release notes go in `CHANGELOG.md`.
- Run locally: `npm run serve`, then http://localhost:4173/demo/.
- Configurator deploy: every push to main, `.github/workflows/pages.yml` (D004).
- Release: bump `package.json` version, tag `vX.Y.Z`, push, `npm publish --access public` with the Owner's token, then the Owner approves the staged release.

## Records

- Goals: `GOALS.md`, `docs/goals-archive.md` (local only)
- Deploys: `docs/deploy-log.md`
- Decisions: `docs/decisions/README.md`
