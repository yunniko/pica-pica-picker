# D015 · Colours are tokens; dark, light and auto themes; forced colours honoured

Date: 2026-12-04 · Goal: G-002 M3 · Status: active (superseded by: —)
Context: The picker was dark only, with hard-coded colours, some below WCAG contrast, and it ignored forced colours and narrow containers.
Decision: Every colour is a `--ppp-*` token; `theme="dark|light|auto"` defaults to `auto`; colour surfaces opt out of forced colours, everything else uses system colours; rows wrap in narrow containers.
Force: requirement for contrast and forced colours (WCAG 1.4.3, 1.4.11); judgment for the rest. The `auto` default is the Owner's choice (2026-12-04).
Rejected: `dark` default (Owner chose `auto`; dark hosts set `theme="dark"`); `light-dark()` (above the D012 browser floor).
Consequence: A colour literal in the CSS other than the black and white rings over user colours fails a unit test; both presets keep 4.5:1 text and 3:1 controls.
Evidence: docs/reviews/2026-12-04-architecture-plan.md
