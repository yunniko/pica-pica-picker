# D018 · Testing: unit per pure module, seeded fuzz, three browser engines

Date: 2026-12-04 · Goal: G-002 M2 · Status: active (superseded by: —)
Context: Tests ran in Chromium only and reached into private members, so behaviour in other engines and the pure logic were not checked directly.
Decision: `node:test` units for every `src/core/` module; seeded, reproducible fuzz for color-model round trips, Lab gamut, nudge-and-back identity and the Mixer light cache; Playwright projects for Chromium, Firefox and WebKit; shared helpers in `tests/helpers/`; e2e tests assert only what a user or the public API can see. React and Vue run in a dev-only Vite fixture under tests/frameworks.
Force: judgment; the React and Vue fixture is the maintainer's choice of 2026-12-04.
Rejected: fuzz with an unseeded generator (failures could not be reproduced); type-checking the framework examples without running them (the maintainer chose running them).
Consequence: A failing fuzz case is reproduced from its printed seed; a new e2e test uses `tests/helpers/` and public API only.
Evidence: tests/unit/; tests/helpers/; playwright.config.mjs; docs/reviews/2026-12-04-architecture-plan.md
