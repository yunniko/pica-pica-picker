# D016 · Roving keyboard groups, Escape not swallowed, one warning per host mistake

Date: 2026-12-04 · Goal: G-002 M3–M4 · Status: active (superseded by: —); supersedes D006 in 0.9.0
Context: Every tab and button was a tab stop, there was no confirm shortcut, Escape was swallowed in the default configuration, and host mistakes failed silently.
Decision: Tabs, sort, similar and model rows are roving groups with manual activation; Ctrl/Cmd+Enter and Enter on the selected swatch or in the hex field confirm; Escape is only prevented to clear the search; host programming errors give one deduplicated `console.warn`. In 0.9.0 `cancel` stops bubbling.
Force: judgment.
Rejected: renaming `cancel` (every listener would change); automatic tab activation (fires `palettechange` per arrow key).
Consequence: Setters never throw; pure colour functions throw `TypeError`. A new focusable row joins a roving group rather than adding tab stops.
Evidence: docs/reviews/2026-12-04-architecture-plan.md
