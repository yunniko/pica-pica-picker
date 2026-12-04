# D001 · Vanilla JS custom element, node:test units, Playwright e2e

Date: 2026-12-03 · Goal: G-001 M1 · Status: active; "no build step" narrowed to consumers by D013
Context: The imported library is a dependency-free ES-module web component with Playwright tests; open-sourcing it needs a test and tooling stack.
Decision: Keep plain JavaScript with no build step; add unit tests on Node's built-in `node:test`, keep Playwright for browser tests, and format with the Company Prettier config.
Force: judgment — "no dependencies, no build step" is the library's main promise to users; a test runner dependency would not break it, but node:test does the job without one.
Rejected: TypeScript source (needs a build, which the package promises it does not); Vitest (portfolio standard for TypeScript projects, adds a dev dependency for nine pure-function tests).
Consequence: Types are hand-written in `index.d.ts` and `mixer.d.ts` and must change with the API.
Evidence: tests/unit/color.test.mjs; package.json
