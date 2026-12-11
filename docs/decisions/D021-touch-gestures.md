# D021 · A touch changes a control only after a tap, a sideways move or a hold

Date: 2026-12-11 · Goal: G-002 M5 · Status: active (superseded by: —)
Context: On a phone, a vertical swipe over the color field, the sliders or the Mixer field changed the color instead of scrolling the page.
Decision: `src/gesture.js` drives every drag surface and range input: a mouse or pen drags at once; a touch acts only on a tap, a sideways move past 8 px, or a press held 350 ms; a vertical move hands the touch to the browser to scroll.
Force: requirement — the maintainer's report that scrolling a partly visible picker on a phone changed its controls.
Rejected: `touch-action: none` (the page cannot scroll over the picker at all); native range inputs (Android Chrome moves the thumb on touchstart, before a scroll is known).
Consequence: Range inputs take no pointer events: `rangeDrag` maps the pointer and fires their own `input`/`change` events, while keys and assistive technology still use them natively. A new drag surface goes through `pointerDrag`.
Evidence: tests/touch.spec.mjs (failed on the previous code: 4 of 8); tests/picker.spec.mjs "mouse drag along the hue slider"
