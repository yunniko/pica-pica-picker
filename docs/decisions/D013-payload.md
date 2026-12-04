# D013 · Lazy XKCD names, split icons, generated tables, a minified `dist/` for CDNs

Date: 2026-12-04 · Goal: G-002 M4 · Status: active (superseded by: —)
Context: Every page loaded the 17 kB XKCD table and the Mixer's icons whether it showed them or not, the generated tables had no generator, and CDN users fetched about 25 unbundled modules.
Decision: The XKCD table loads by dynamic `import()` when names are shown (`colorName` stays synchronous and gives "" for a nearest name until then; `namesReady` and `pica-pica-picker/xkcd` load it on request); Mixer icons ship in `src/mixer/icons.js`; `scripts/gen-*.mjs` write the tables; `prepack` builds `dist/*.min.js`, which `unpkg` and `jsdelivr` name and `exports` does not.
Force: judgment — payload and request count; the 30 kB gzip core budget is the plan's figure.
Rejected: an async `colorName` (breaks every caller); `exports` pointing at `dist` (worse debugging and tree-shaking); committing `dist`.
Consequence: Consumers need no build step; publishing needs `prepack`. CI fails on generator drift and on a core over budget. Each `dist` file carries the notices of the third-party code it contains.
Evidence: scripts/build.mjs; scripts/gen-icons.mjs; tests/names.spec.mjs; tests/unit/names.test.mjs
