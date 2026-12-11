# D019 · Open-source basics, a gated release workflow, one spelling, neutral records

Date: 2026-12-11 · Goal: G-002 M5 · Status: active (superseded in part by: D023)
Context: The evaluation found the repository missing a changelog, release, contribution and security notes, a screenshot and a browser-support statement, and its records written in internal language.
Decision: Keep `CHANGELOG.md`, CONTRIBUTING, SECURITY, issue forms and a PR template; release from a `v*` tag through `.github/workflows/release.yml`, which waits for the `npm` Environment's reviewer and publishes with npm trusted publishing; write "color" throughout; keep the records public with neutral wording.
Force: judgment; the spelling is a tie-break (the API already said `color`).
Rejected: changesets or release-please (one maintainer); git-ignoring the records (they explain the code); a stored npm token in CI (trusted publishing needs none).
Consequence: A release is a version bump, a changelog section and a tag; nothing publishes until the Environment reviewer approves the run. Goal ids in decision headers are opaque references to the maintainer's notes.
Evidence: docs/reviews/2026-12-04-full-evaluation.md (F-D2, docs minors); docs/reviews/2026-12-04-architecture-plan.md
