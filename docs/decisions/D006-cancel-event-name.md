# D006 · The `cancel` event keeps its name; the dialog collision is documented

Date: 2026-12-03 · Goal: G-001 M1 · Status: active (superseded by: —)
Context: The review found that the picker's bubbling, composed `cancel` event reaches a surrounding `<dialog>`, which treats an event of that name as a request to close.
Decision: Keep the name and document `e.stopPropagation()` in the README.
Force: judgment — renaming breaks every existing listener, and the collision only matters inside a dialog.
Rejected: renaming to `pickercancel` (breaking change for a niche case); making the event non-bubbling (breaks listeners placed on ancestors).
Consequence: A 1.0 release is the place to reconsider the name.
Evidence: docs/reviews/2026-12-03-code-review.md
