# Migrating from 0.8 to 0.9

0.9.0 changes how the picker holds its settings, so that it behaves like a native form control. Most pages need no change. Read the list below and check each item that your code uses.

## Settings

**An attribute and its property are one value.** In 0.8 a property set from script hid the attribute for good. Now whichever was written last wins:

```js
picker.heading = "Thread colour";
picker.setAttribute("heading", "Paint colour"); // 0.8: still "Thread colour". 0.9: "Paint colour"
picker.removeAttribute("heading"); // 0.9: back to the default
```

Assigning `undefined` also restores the default.

**The picker no longer writes attributes on itself.** In 0.8, setting `picker.theme` or `picker.touch` added the matching attribute. If your CSS selects `pica-pica-picker[theme="dark"]` or `[touch]`, use the custom states instead: `pica-pica-picker:state(dark)`, `:state(light)` and `:state(touch)`. Browsers without custom states (before Chrome 125, Firefox 126, Safari 17.4) show the default light, compact picker.

**Changes are applied in a batch.** Assignments made in one go are applied together once your code finishes. A test that reads the picker's DOM right after setting something should first `await picker.updateComplete`.

## Current values

`current`, `selectedId`, `palette`, `sort`, `similar`, `tolerance` and `model` now behave like `<input>.value`. Assigning one applies it at once and fires no event. The person can change it afterwards; assigning `null` hands it back to its `default*` option.

- **`palette` is no longer a lock.** In 0.8 it was controlled: the tab only moved if you wrote back the id from `palettechange`. Now the person can switch tabs freely. To keep a single palette, use `only="<palette id>"`. Remove any `palettechange` handler that only wrote `palette` back.
- **`sort`, `similar` and `tolerance` can be assigned.** They were read-only. To restore a saved view, assign them instead of `defaultSort`, `defaultSimilar` and `defaultTolerance`.
- **`default*` options move only untouched settings.** Changing `defaultSort` after the person has picked a sort no longer overrides their choice.
- **`selectedId` wins over `current`.** When both are assigned together, the swatch id decides the colour, in either order. An id that no palette has yet is kept and applied when its palette arrives.

## Palettes and marks

- **`palettes = []` shows no palettes.** In 0.8 it brought back the built-ins; `palettes = null` does that now.
- **Marks are per palette.** `inUse` and `chosen` accept an id, which marks that id in every palette as before, or `{ id, paletteId }`, which marks one swatch. Reading them, and `inusechange`'s `all`, gives the same mix. Code that expects only strings should check for objects. A swatch the person marks is stored as `{ id, paletteId }`. When the person unmarks a swatch that a bare id marked, the id stays marked in the other palettes, as `{ id, paletteId }` entries.
- **`id` and `name` are optional** on palettes and swatches, in the types as well as at run time.

## Events

**`cancel` no longer bubbles.** Listen for it on the picker itself. A listener on a parent element or a `<dialog>` no longer receives it. If you checked `e.target === dialog` in the dialog's `cancel` handler to tell the two apart, that check can go.

## Interface text

Each slider label is its own key. Replace the packed 0.8 keys:

| 0.8                     | 0.9                                                |
| ----------------------- | -------------------------------------------------- |
| `ch_rgb: "R\|G\|B"`     | `ch_rgb_r`, `ch_rgb_g`, `ch_rgb_b`                 |
| `ch_lab: "L\|a\|b"`     | `ch_lab_l`, `ch_lab_a`, `ch_lab_b`                 |
| `ch_cmyk: "C\|M\|Y\|K"` | `ch_cmyk_c`, `ch_cmyk_m`, `ch_cmyk_y`, `ch_cmyk_k` |
| `ch_okhsl: "H\|S\|L"`   | `ch_okhsl_h`, `ch_okhsl_s`, `ch_okhsl_l`           |

The packed form still works in 0.9, with a console warning, and is removed in 0.10. In TypeScript, `strings` now only accepts known keys (`Partial<PickerStrings>`), so a misspelt key is a compile error.

## The Mixer

The `Mixer` export, its types and `registerMixer` are removed. `import "pica-pica-picker/mixer"` still adds the Mixer tab to every picker, and its options and events are unchanged.

## Colour names and loading

The XKCD colour-name list (about 12 KB gzipped) now loads on its own the first time a picker shows names. Until then a free colour shows no "≈ name", and `colorName()` returns no nearest name. `await picker.namesReady` waits for the list; `import "pica-pica-picker/xkcd"` bundles it with your code so it is there from the start.

For CDN use, load the minified bundles in `dist/`, for example `https://cdn.jsdelivr.net/npm/pica-pica-picker@0.9.0/dist/index.min.js`. The `src/` paths still work.

## Colour functions

`rgbToHex` throws a `TypeError` unless it is given an array of three channels. In 0.8, `rgbToHex([1, 2])` returned a broken string.

## TypeScript

- `ResolvedSwatch`, passed to custom sort and `similarTest` functions, has `okhsl: { h, s, l }`.
- `DEFAULT_STRINGS` is `Readonly<PickerStrings>`.
- For React 19, `import type {} from "pica-pica-picker/react"` types the `<pica-pica-picker>` tag.
