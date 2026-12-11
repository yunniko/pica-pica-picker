# D015 · Colors are tokens; dark, light and auto themes; forced colors honoured

Date: 2026-12-04 · Goal: G-002 M3 · Status: active (superseded by: —)
Context: The picker was dark only, with hard-coded colors, some below WCAG contrast, and it ignored forced colors and narrow containers.
Decision: Every color is a `--ppp-*` token; `theme="dark|light|auto"` defaults to `auto`; color surfaces opt out of forced colors, everything else uses system colors; rows wrap in narrow containers.
Force: requirement for contrast and forced colors (WCAG 1.4.3, 1.4.11); judgment for the rest. The `auto` default is the maintainer's choice (2026-12-04).
Rejected: `dark` default (the maintainer chose `auto`; dark hosts set `theme="dark"`); `light-dark()` (above the D012 browser floor).
Consequence: A color literal in the CSS other than the black and white rings over user colors fails a unit test; both presets keep 4.5:1 text and 3:1 controls.
Evidence: docs/reviews/2026-12-04-architecture-plan.md
