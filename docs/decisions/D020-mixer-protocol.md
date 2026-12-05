# D020 · The Mixer reaches the picker only through PickerHost, versioned by MIXER_PROTOCOL

Date: 2026-12-05 · Goal: G-002 M4 · Status: active (superseded by: —)
Context: With `registerMixer` withdrawn (D014), the Mixer and the picker still meet somewhere, and a CDN copy and a bundled copy of the package can both be on one page.
Decision: The Mixer imports no picker module, uses only `PickerHost`, and registers in a global registry keyed by `MIXER_PROTOCOL`; a mismatched Mixer is refused with a warning.
Force: judgment — keeps the Mixer's internals free to change while two copies of the package interoperate or refuse loudly.
Rejected: importing picker modules from the Mixer (couples their internals); a silent refusal (a missing tab with no clue why).
Consequence: A change to `PickerHost` bumps `MIXER_PROTOCOL`; lint forbids picker imports under `src/mixer/`.
Evidence: src/view/context.js; eslint.config.js; tests/state-model.spec.mjs
