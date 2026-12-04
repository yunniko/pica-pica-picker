# Handover — pica-pica-picker

Last revised: 2026-12-04 at the 0.7.1 commit

## What it is

`<pica-pica-picker>`, a dependency-free color picker web component for pixel-art and craft tools, with an optional Mixer add-on. It is published on npm as `pica-pica-picker` (D007) and on GitHub at github.com/yunniko/pica-pica-picker (MIT). A configurator page runs on GitHub Pages at https://yunniko.github.io/pica-pica-picker/. It was renamed from pixel-color-picker 0.6.0 (D002).

## Architecture

- `src/index.js` re-exports the component, palettes and colour math. `src/pica-pica-picker.js` is the element; an `OPTIONS` table in it drives every attribute and property, typed bool/str/num/list/json.
- The element renders into a shadow root. Properties set before upgrade are captured in the constructor and applied on first connect; initialisation runs once, so moving the element keeps its state.
- `src/mixer.js` registers itself on import via `registerMixer`; connected pickers are tracked in a live set and re-render. Paint mixing uses the vendored `src/vendor/spectral.js`.
- `src/color.js` is pure functions (OKLab/OKLCH, Okhsl, CIELAB D65, CMYK, HSV), unit-tested without a browser. `src/xkcd.js` and `src/icons.js` are generated data tables.
- Types are hand-written, one file per published subpath: `index.d.ts` (component; re-exports the other two), `color.d.ts`, `palettes.d.ts` and `mixer.d.ts`, mapped in the `exports` field of `package.json`.
- `demo/index.html` + `demo/configurator.js` + `demo/configurator.css`: a `GROUPS` schema of form fields; each change rebuilds the picker and the generated code; settings live in the URL hash as a diff from defaults. It imports `../src/`, so the published site runs main. `demo/examples.html` is the original demo. The header picture is `demo/img/magpie.jpg` (Gemini-generated, outside the MIT licence, `THIRD_PARTY_NOTICES.md`).
- Tests: `tests/unit/` (node:test: colour math, SSR import); `tests/types/` (compile-only: each subpath resolves to its declarations); `tests/picker.spec.mjs` and `tests/configurator.spec.mjs` (Playwright, Chromium), served by `tests/server.mjs` on 127.0.0.1:4173 with `tests/fixture.html`; `tests/snippets.spec.mjs` runs the README example and the configurator's generated code in `tests/blank.html`, with the CDN URLs served from the checkout.
- Known weaknesses are listed in `docs/reviews/2026-12-03-code-review.md`.

## Rules in force

- No runtime dependencies and no build step: the package's promise in README (D001).
- `src/vendor/`, `src/xkcd.js` and `src/icons.js` are excluded from Prettier: vendored or generated data kept byte-for-byte (`.prettierignore`).
- An API change updates the matching `.d.ts` file. `npm run test:types` checks that the subpaths resolve, but not that the declarations match the code.
- The CDN version in the README and in `demo/configurator.js` equals `package.json`'s version (enforced by `tests/snippets.spec.mjs`), so a release bumps all three.
- `GOALS.md` and `docs/goals-archive.md` stay out of the public repo (`.gitignore`): they hold the Owner's working notes.
- An npm release uploaded with a token is staged until the Owner approves it on npmjs.com with their own two-factor check (D007).

## Operations

- Test: `npm test` (unit, types, then e2e); `npm run format:check`. CI runs all of them: `.github/workflows/ci.yml`. Release notes go in `CHANGELOG.md`.
- Run locally: `npm run serve`, then http://localhost:4173/demo/.
- Configurator deploy: every push to main, `.github/workflows/pages.yml` (D004).
- Release: bump `package.json` version, tag `vX.Y.Z`, push, `npm publish --access public` with the Owner's token, then the Owner approves the staged release.

## Records

- Goals: `GOALS.md`, `docs/goals-archive.md` (local only)
- Deploys: `docs/deploy-log.md`
- Decisions: `docs/decisions/README.md`
