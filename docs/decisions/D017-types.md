# D017 · Typed string keys, generated element manifest, types-only React subpath

Date: 2026-12-04 · Goal: G-002 M4 · Status: active (superseded by: —)
Context: `strings` took any key, the slider labels were packed "A|B|C" strings, the declarations had wrong required fields and no `okhsl`, and editors and React had no element description.
Decision: `PickerStrings` types every key (the Mixer augments it) and each channel label is its own key; `Swatch.name`, `Palette.id` and `Palette.name` are optional; `ResolvedSwatch` gains `okhsl`; `prepack` writes `custom-elements.json` from the code and `index.d.ts`; `pica-pica-picker/react` adds JSX types only.
Force: judgment — typed keys catch misspellings; generated files cannot drift.
Rejected: JSX in `index.d.ts` (breaks consumers without React types); `tsd` (tsc with `@ts-expect-error` does the same); `lab` on every swatch (one more conversion per swatch on 10k palettes; `hexToLab` gives it on demand).
Consequence: The packed `ch_<model>` form is read, with a warning, until 0.10. `check:api` fails when the string keys and their declarations differ. React 19 forwards events to lower-case `on<event>` props.
Evidence: scripts/gen-cem.mjs; scripts/check-api.mjs; tests/types/strings.test-d.ts; tests/types/react.test-d.tsx; tests/unit/cem.test.mjs
