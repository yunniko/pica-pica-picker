# D009 · Pure core modules, view modules through a context object, every module ≤ 500 lines

Date: 2026-12-04 · Goal: G-002 M2 · Status: active (superseded by: —)
Context: The element was one 1,741-line file and the Mixer 691 lines; logic could not be unit-tested without a browser, and the Mixer reached into the element's private members.
Decision: Logic without DOM lives in `src/core/`, drawing and input in `src/view/`, the Mixer in `src/mixer/`; view modules and the Mixer reach the element only through the `PickerContext` stored under a module-private Symbol (`src/view/context.js`).
Force: judgment — the 500-line trigger is the Company standard; the context object is how view modules obey the no-`_member` lint rule.
Rejected: one module per concern with direct element access (the lint rule would forbid it); a public host API now (that is the 0.9 Mixer change, D014).
Consequence: A view module gets what it needs by adding to `PickerContext`, never by reading an underscore member; the public `registerMixer` signature is unchanged until 0.9.
Evidence: src/view/context.js; src/pica-pica-picker.js; tests/unit/; commit c4e657c
