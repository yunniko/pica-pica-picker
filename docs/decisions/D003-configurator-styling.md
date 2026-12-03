# D003 · Configurator keeps its colours in one CSS file, not a tokens file

Date: 2026-12-03 · Goal: G-001 M2 · Status: active (superseded by: —)
Context: UI_STANDARDS.md asks each project for a design tokens file and the ui-kit checks; the configurator is one static demo page for a library whose own look is its CSS variables.
Decision: Define the page's colours once as custom properties at the top of `demo/configurator.css`, taken from the header illustration, and do not adopt ui-kit for this page.
Force: judgment — ui-kit's tokens and checks target application screens; this page has one form, one preview and one code block.
Rejected: copying ui-kit in (more tooling than page); reusing the picker's own `--ppp-*` variables for the page (couples the library's theme to its demo).
Consequence: If the page grows beyond a single configurator, revisit and adopt ui-kit.
Evidence: demo/configurator.css; tests/configurator.spec.mjs
