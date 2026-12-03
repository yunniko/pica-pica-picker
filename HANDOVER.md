# Handover — pica-pica-picker

Last verified: 2026-12-03 at fd859be

## Current state

- `<pica-pica-picker>`, a dependency-free color picker web component, version 0.7.0 (renamed from pixel-color-picker 0.6.0, D002).
- Optional Mixer add-on (`src/mixer.js`) with light and paint (spectral.js) mixing.
- Configurator page at `demo/index.html`: every option as a form field, live preview, event log, generated code, settings in the URL hash. The original demo is `demo/examples.html`.
- Tests: 10 unit (`node --test`), 50 Playwright (Chromium), all passing; Prettier check clean; `tsc --noEmit --strict` passes on `index.d.ts` and `mixer.d.ts`.
- Code review and its deferred findings: `docs/reviews/2026-12-03-code-review.md`.
- Public at github.com/yunniko/pica-pica-picker, tag `v0.7.0`; configurator live at https://yunniko.github.io/pica-pica-picker/. Not on the npm registry (D005); install from the tag verified.
- The magpie illustration's source and licence are not yet recorded (`THIRD_PARTY_NOTICES.md`).

## How things fit together

- `src/index.js` re-exports the component, palettes and colour math; `src/pica-pica-picker.js` is the element. An `OPTIONS` table in it drives every attribute and property.
- `src/mixer.js` registers itself on import via `registerMixer`; pickers already connected re-render.
- `src/color.js` is pure functions, unit-tested without a browser.
- `demo/configurator.js` holds a `GROUPS` schema of fields; each change rebuilds the picker and the code sample. It imports `../src/`, so the published site runs main.
- `tests/server.mjs` serves the package root on 127.0.0.1:4173 for Playwright and local use.
- `.github/workflows/pages.yml` copies `demo/` and `src/` into a Pages site with a redirect at the root (D004); `ci.yml` runs format check, unit and e2e tests.

## Rules in force

- No runtime dependencies and no build step: it is the package's promise in README (D001).
- `src/vendor/`, `src/xkcd.js` and `src/icons.js` are excluded from Prettier: vendored or generated data kept byte-for-byte (`.prettierignore`).
- Types are hand-written: an API change must update `index.d.ts` / `mixer.d.ts` and pass `tsc --noEmit --strict` on them.
- `GOALS.md` stays out of the public repo (`.gitignore`): it holds the Owner's working notes.

## Next steps and open questions

- PENDING: the Owner to give the magpie illustration's source and licence for `THIRD_PARTY_NOTICES.md`.
- Deferred review findings (performance, ARIA structure, Chromium-only tests): see the review document.
- npm publishing, if the Owner wants it (D005).
- Projects that vendored 0.6.0 must switch to the new tag and `--ppp-*` variables when they upgrade (D002).

## Deploy log

| Date       | Commit  | What changed                                             | How verified                                                                                                        |
| ---------- | ------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| 2026-12-03 | fd859be | First public release 0.7.0; configurator on GitHub Pages | Pages and CI runs green; live page loaded in Chromium: picker, Mixer, header image, commit logged, no errors or 4xx |

## Decisions

See `docs/decisions/README.md`.
