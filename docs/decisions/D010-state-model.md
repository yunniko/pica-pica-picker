# D010 · One live value per option, last write wins; current values behave like `<input>.value`

Date: 2026-12-04 · Goal: G-002 M4 · Status: active (superseded by: —)
Context: Attributes and properties were separate layers, so a property shadowed later attribute changes, writing back the committed colour lost its swatch, and configuration changes reset what the person had chosen.
Decision: In 0.9.0 an attribute and its property write one store (removal or `undefined` restores the default, nothing reflects); `current`, `selectedId`, `palette`, `sort`, `similar`, `tolerance` and `model` apply at once and fire nothing; `default-*` applies only while the setting is untouched; identity is `(paletteId, id)`; DOM updates batch in a microtask behind `updateComplete`.
Force: judgment — the native form-control precedent.
Rejected: hard-controlled props (a custom element gets no host re-render); a property layer over attributes (the bug); a `reset()` method.
Consequence: A host test reads the DOM after `await el.updateComplete`. `palette` is no longer a lock (use `only`); `palettes = []` means none, `null` the built-ins; `inUse`, `chosen` and `inusechange.all` hold ids or `{ id, paletteId }`.
Evidence: src/view/option-store.js; src/view/current-values.js; src/core/marks.js; docs/reviews/2026-12-04-architecture-plan.md
