# D023 · The release workflow publishes with an Environment-scoped npm token until trusted publishing is linked

Date: 2026-12-11 · Goal: G-002 M5 · Status: active (superseded by: —)
Context: D019 chose npm trusted publishing with no stored token, but linking it needs the maintainer's npmjs.com login, and the maintainer wants tag releases to work with the token already issued.
Decision: `release.yml` passes the `npm` Environment's `NPM_TOKEN` secret to `npm publish`; npm prefers trusted publishing once it is linked.
Force: requirement — the maintainer's instruction (2026-12-11) to release with the issued token.
Rejected: a repository-wide secret (any workflow could read it; the Environment's reviewer gate guards this one); publishing only from the maintainer's machine (tag releases would fail).
Consequence: The secret is stored by the maintainer, never by an agent, and is deleted once trusted publishing is linked.
Evidence: .github/workflows/release.yml
