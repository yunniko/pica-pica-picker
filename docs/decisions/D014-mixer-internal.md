# D014 · The Mixer extension point is withdrawn; the Mixer talks to a narrow host

Date: 2026-12-04 · Goal: G-002 M3–M4 · Status: active (superseded by: —)
Context: `registerMixer` and the `Mixer` export made the Mixer's internals public API, and the Mixer reached into the element; its caches grew without bound and its controls were pointer-only.
Decision: In 0.9.0 the `Mixer` export and types go and registration becomes internal; from 0.8.0 the Mixer's caches are bounded, its raster is reused across rotation, and its corners, shape and mix buttons work from the keyboard without selecting a colour.
Force: judgment — making an internal API public later is free; withdrawing a public one needs a major version. Owner confirmed the withdrawal on 2026-12-04.
Rejected: a public panel API (freezes the internals); a Worker or WebGL renderer (cost out of proportion).
Consequence: Before 0.9.0 the public `registerMixer` signature stays. From 0.9.0 the Mixer imports no picker module and uses only `PickerHost`; a change to it bumps `MIXER_PROTOCOL`.
Evidence: src/view/context.js; eslint.config.js; docs/reviews/2026-12-04-architecture-plan.md
