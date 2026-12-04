# D011 · Version path: 0.7.1, 0.8.0, 0.9.0, then 1.0.0

Date: 2026-12-04 · Goal: G-002 M1 · Status: active (superseded by: —)
Context: The full evaluation's fixes range from bug fixes to breaking API changes, and the package already has public users of 0.7.0.
Decision: Ship 0.7.1 (fixes only), 0.8.0 (structure, rendering, accessibility, theming; no API break), 0.9.0 (every breaking change, with a migration guide), then 1.0.0 with no API change from 0.9, after cross-stitch has moved to 0.9.
Force: judgment
Rejected: going straight to 1.0 (it would freeze an API no consumer has tried); breaking changes in 0.8 (regressions could not be told apart from intended changes).
Consequence: A change that breaks the API waits for 0.9.0; 0.8.x accepts only compatible changes. CHANGELOG.md records each release.
Evidence: docs/reviews/2026-12-04-architecture-plan.md; CHANGELOG.md
