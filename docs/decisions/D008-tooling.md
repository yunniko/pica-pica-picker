# D008 · Tooling: tsc via JSDoc, ESLint, knip, package checks

Date: 2026-12-04 · Goal: G-002 M2 · Status: active (superseded by: —)
Context: The package shipped untyped source and hand-written declarations with nothing to catch drift, dead code or packaging mistakes.
Decision: Type-check the JavaScript source with tsc (`checkJs`, `strict`, JSDoc types), lint it with an ESLint flat config, find unused code with knip, compare the hand-written `.d.ts` files with the source in `scripts/check-api.mjs`, and check the packed tarball with publint and attw; all run in CI.
Force: requirement — the maintainer asked for tsc, ESLint and knip on 2026-12-04; the configuration is judgment.
Rejected: generating `.d.ts` from JSDoc (table-driven accessors and event overloads do not emit); type-aware typescript-eslint (tsc already checks types).
Consequence: Source changes keep `npm run typecheck`, `lint`, `knip` and `check:api` green; the project lint rules (500-line modules, no `_member` access except on `this`, `requestAnimationFrame` only in `src/view/frames.js`) are enforced, not remembered.
Evidence: tsconfig.json; eslint.config.js; knip.json; scripts/check-api.mjs; docs/reviews/2026-12-04-architecture-plan.md
