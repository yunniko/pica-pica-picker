# Code review — pixel-color-picker 0.6.0 before open-sourcing

Date: 2026-12-03 · Goal: G-001 M1 · Reviewed: the Owner's 0.6.0 release zip (commit 0de013a)

Scope: `src/` (component, Mixer, colour math, palettes), `index.d.ts`, `package.json`, the test server and the Playwright suite. The review looked for correctness bugs, web-component lifecycle errors, accessibility, security (HTML injection, the test server) and packaging problems.

## Fixed in 0.7.0

The lifecycle, state, options, keyboard, SSR, Mixer-lightness and colour-math fixes have regression tests; the wheel, live-set, multi-pointer, keyup, paint-cache, test-server and type fixes were checked by hand and by the existing suite only (types: `tsc --noEmit --strict`). The browser tests in `tests/picker.spec.mjs` → "open-source review fixes" were run against the 0.6.0 source and all 9 failed, then all 9 passed on the fixed source.

| Area        | Finding                                                                                                                                            | Fix                                                                                |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Lifecycle   | Properties set before the element upgrades (common with frameworks and lazy loading) were stored as own properties and shadowed the class setters. | They are captured in the constructor and applied on the first connect.             |
| Lifecycle   | Moving the element in the DOM re-ran initialisation and reset the committed colour, sort and Similar choices.                                      | Initialisation runs once; `disconnectedCallback` cancels pending frames and drags. |
| Lifecycle   | `registerMixer` re-rendered pickers found by `document.querySelectorAll`, missing pickers inside other shadow roots.                               | Pickers register in a live set when connected.                                     |
| State       | After `palettes` was reassigned, `selectedId` snapped the selection back over a colour committed since.                                            | The id is resolved only once per value.                                            |
| State       | A palette changed in place and assigned again kept its old swatches (stale normalisation cache).                                                   | The cache is cleared for every assigned palette.                                   |
| State       | `cancel()` during a drag still committed on release.                                                                                               | `cancel()` clears the pending commit.                                              |
| Options     | `touch="false"` turned touch mode on (attribute presence); the string `"false"` as a boolean property read as true.                                | Booleans are coerced; the CSS selector excludes `touch="false"`.                   |
| Options     | `grey-chroma="0"` fell back to 0.03.                                                                                                               | 0 is honoured.                                                                     |
| Keyboard    | Escape in the search field cancelled the whole pick instead of clearing the search.                                                                | Escape clears non-empty search text first.                                         |
| Input       | The mouse wheel over a tab row that does not scroll was swallowed.                                                                                 | Only handled when the row overflows.                                               |
| SSR         | Importing the package on a server threw (`HTMLElement` undefined).                                                                                 | Base class and `customElements.define` are guarded.                                |
| Mixer       | Lightness slider to 0 or 1 and back lost the hue and saturation.                                                                                   | The slider keeps the hue and saturation it started from.                           |
| Mixer       | A second finger or pointer took over a drag; Tab's keyup ended a drag that never started.                                                          | Drags follow one pointer id; keyup ends only keyboard moves.                       |
| Mixer       | The paint-mix cache key did not match the quantised ratio, so it missed.                                                                           | Ratio quantised to 1/40 before mixing.                                             |
| Colour math | `hexToRgb` rejected `#RGB` and failed silently on bad input; `rgbToHex` printed `NaN`.                                                             | Normalised input, `TypeError` naming the value, non-finite reads as 0.             |
| Test server | A malformed URL escape crashed it; path containment used string prefix only; listened on all interfaces.                                           | 400 on bad escapes, resolved containment check, bound to 127.0.0.1.                |
| Types       | `Selection` shadowed the DOM's global type; `./mixer`, `./color` and `./palettes` had no types; custom sort `icon` missing.                        | `PickerSelection`, `mixer.d.ts`, per-entry `types`.                                |

## Checked and found sound

- HTML built from palette names, codes and strings is escaped before it reaches `innerHTML`.
- OKLab, Okhsl and CIELAB D65 constants match the references; unit tests pin white, red and the Okhsl round-trip (`tests/unit/color.test.mjs`).
- Hue wrap-around in the Similar filter and sort.

## Deferred (known, not fixed in 0.7.0)

Performance

- Every option change rebuilds the grid; there is no virtualisation. 3000 swatches stay within the existing performance test, larger palettes are untested.
- `nameSource="palettes"` recomputes OKLab for every swatch on every frame of a drag.
- Paint mode in the Mixer costs about 95 ms per frame while the ring is dragged (measured in the review session, Chromium, 2026-12-03; no test pins it).

Accessibility

- The eyedropper button sits inside the `tablist`; tabs have no `aria-controls`/`tabpanel`; the palette strip has no role; the empty-state message sits inside the `listbox`.
- Sort direction is shown only by an icon; the in-use button has both a label and `aria-pressed`, which some screen readers read twice.

Behaviour

- The `cancel` event reaches a surrounding `<dialog>` (documented; see D006).
- The sort cache ignores custom comparators that change behaviour without changing id.
- The hover highlight stays when the grid loses focus.
- `moveCorner` cannot recover if the starting Mixer polygon is already self-intersecting.
- Okhsl → RGB → Okhsl can drift by up to 3.6 levels near the gamut edge; this is inherent to the reference algorithm. Lab and CMYK sliders round to integers.

Testing

- Playwright runs Chromium only.
- `playwright.config.mjs` hard-codes port 4173 with `reuseExistingServer`.
