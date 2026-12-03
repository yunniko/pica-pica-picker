# D005 · Distributed from GitHub tags, not the npm registry

Date: 2026-12-03 · Goal: G-001 M3 · Status: superseded (superseded by: D007)
Context: An open-source JS library is usually published on npm, but the Owner's request named only a public GitHub repository and a published page.
Decision: Users install from a GitHub tag (`npm install github:yunniko/pica-pica-picker#v0.7.0`) or a jsDelivr GitHub URL; nothing is published to the npm registry.
Force: requirement — publishing to npm needs an npm account and is an outward step the Owner did not ask for (OPERATIONS.md §4).
Rejected: publishing to npm now (needs the Owner's account and approval).
Consequence: Publishing to npm later needs only `npm publish`; `files` and `exports` in package.json are already set for it.
Evidence: package.json; README.md
