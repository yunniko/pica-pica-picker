# Goals archive — pica-pica-picker

### G-001 · Open-source the color picker as Pica Pica Picker — DONE

- **What:** the Owner's color picker library (0.6.0 zip from Downloads) as a public open-source project named Pica Pica Picker: reviewed, fixed, documented, on public GitHub, with a published demo/configuration page whose header is the Owner's magpie illustration.
- **Why:** make the picker usable by others and give it a page where people can try and configure it.
- **Acceptance criteria:** code review written down with its findings fixed or listed; README documents install and every option; public repo `yunniko/pica-pica-picker`; configurator live on the web with the magpie header; tests and format check green in CI.
- **Constraints:** the name — Owner instruction 2026-12-03. Public repo and published page — approved by the request itself. npm publishing was not asked for (escalation tier, D005).

**Milestones:**

- [x] M1 — import, rename, code review, fixes with regression tests (review: `docs/reviews/2026-12-03-code-review.md`)
- [x] M2 — configurator page with the magpie header, e2e tests
- [x] M3 — docs, Prettier, CI, public repo, GitHub Pages deploy (project pica-pica-picker → GitHub Pages)

**Progress log** (newest first):

- 2026-12-03 — Owner signed off. Illustration source given: generated with Google Gemini (recorded in THIRD_PARTY_NOTICES.md). Archived.
- 2026-12-03 — M3 done: public repo yunniko/pica-pica-picker, tag v0.7.0 at fd859be; CI (format, 10 unit, 50 e2e) and Pages runs green; live configurator verified in Chromium (no page errors, no 4xx); `npm install github:…#v0.7.0` and the jsDelivr URL verified. Goal complete, PENDING sign-off. Open for the Owner: magpie illustration source and licence.
- 2026-12-03 — M1 and M2 done: 10/10 unit, 50/50 Playwright (9 new regression tests fail on 0.6.0, pass on fixes), `tsc --strict` on the d.ts files clean, Prettier clean. M3 in progress: docs written, repo and Pages next. Open for the Owner: source and licence of the magpie illustration (THIRD_PARTY_NOTICES.md).
- 2026-12-03 — goal created from the Owner's request; the request names the outward steps (public repo, published page), taken as the plan acceptance.
