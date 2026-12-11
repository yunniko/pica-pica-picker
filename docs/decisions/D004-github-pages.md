# D004 · Configurator published on GitHub Pages by an Actions workflow

Date: 2026-12-03 · Goal: G-001 M3 · Status: active (superseded by: —)
Context: The maintainer asked for a public repository and a published demo and configuration page.
Decision: Publish `demo/` and `src/` to GitHub Pages from `.github/workflows/pages.yml` on every push to main, with a root page redirecting to `demo/`.
Force: judgment — the page is static and lives with the public repo; Pages costs nothing and keeps it off the shared VPS.
Rejected: a self-hosted server (a new vhost for a static page, and shared infrastructure to maintain); committing a `gh-pages` branch (a second copy of the source to keep in step).
Consequence: The page imports the library from `../src/`, so the site always runs the code on main.
Evidence: .github/workflows/pages.yml
