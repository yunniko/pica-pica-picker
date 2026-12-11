# D007 · Published on the npm registry

Date: 2026-12-03 · Goal: G-001 (after sign-off) · Status: active (superseded by: —)
Context: D005 kept the package off npm because publishing needs the maintainer's account; the maintainer then asked for it and supplied a publish token.
Decision: Publish to npm as `pica-pica-picker` under the maintainer's `julienika` account; README installs from npm.
Force: requirement — maintainer's instruction on 2026-12-03.
Rejected: GitHub-only installs (D005; harder for users than `npm install`).
Consequence: npm staged the token upload as a `0.0.0-stage` placeholder until the maintainer approved it with their own two-factor check, so every token release needs that approval.
Evidence: `npm view pica-pica-picker` shows 0.7.0 as latest; README.md
