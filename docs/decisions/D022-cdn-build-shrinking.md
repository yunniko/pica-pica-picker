# D022 · The CDN build mangles private names, collapses markup whitespace and shares icon attributes

Date: 2026-12-11 · Goal: G-002 M5 · Status: active (superseded by: —)
Context: Adding the touch gestures (D021) put the core bundle about 300 bytes over its 30 kB gzip budget (D013).
Decision: `scripts/build.mjs` mangles `_`-prefixed members and turns each line break left in the minified code into one space; `ico()` sets the fill and stroke style every icon shares, so the generated tables omit them.
Force: requirement — the core-size budget in the goal's acceptance criteria.
Rejected: raising the budget (an acceptance criterion, the maintainer's to change); removing licence banners (they carry the MIT notices).
Consequence: Underscore members are reached only through `this` (D009); every template literal in `src/` must be markup or CSS, where a line break is plain whitespace; `scripts/gen-icons.mjs` fails on an icon whose stroke style differs.
Evidence: tests/picker.spec.mjs and the rest of the e2e suite run against `dist/` (`npm run test:e2e:dist`); the 30 icons render pixel-identical before and after (progress log 2026-12-11)
