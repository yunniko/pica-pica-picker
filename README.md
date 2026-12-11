# Pica Pica Picker

**[Try it in the configurator →](https://yunniko.github.io/pica-pica-picker/)** · [examples](https://yunniko.github.io/pica-pica-picker/demo/examples.html)

![The picker in its dark theme on the color field, and in its light theme on a swatch palette](docs/img/picker.png)

A compact color picker web component, `<pica-pica-picker>`, for pixel-art tools. It has no runtime dependencies and no build step, and works in plain JS, React, Vue, Svelte, Electron, Tauri and Capacitor.

- **All colors:** a saturation/brightness field, a hue bar, a hex field and a color name. Below them are Lab / RGB / CMYK / OKHSL sliders.
- **Swatch palettes:** one tab each. Swatches can carry ids and number codes. You can search by name or code, sort, filter by similar hue/saturation/lightness (hide or fade), and mark swatches "in use" or "chosen".
- **Comparison:** a chip, plus perceptual (OKLCH) "x% lighter/darker" and "x% more/less saturated" readouts.
- **Commit modes:** preview → OK/Cancel, or `confirm="false"` to apply each pick at once. A drag commits once, on release.
- **Keyboard:** full keyboard support, with ARIA roles, a roving tabindex in the grid, and Escape to cancel.
- **Touch:** 44 px touch mode, adjustable with a CSS variable. Swiping up or down over the picker scrolls the page; a tap picks, and a sideways or held drag drags.
- **Optional Mixer add-on:** shapes inside a hue ring, mixing like light or like paint.

Upgrading from 0.8? 0.9 changes how settings behave: see [docs/migrating-to-0.9.md](docs/migrating-to-0.9.md) and the [changelog](CHANGELOG.md).

## Install

**In a plain HTML page, no bundler:** load it from a CDN. This page runs as it is:

```html
<pica-pica-picker id="picker" current="#E34234" style="width:300px"></pica-pica-picker>
<output id="out"></output>
<script type="module">
  import "https://cdn.jsdelivr.net/npm/pica-pica-picker@0.9.0/dist/index.min.js"; // registers <pica-pica-picker>
  const picker = document.getElementById("picker");
  const out = document.getElementById("out");
  picker.addEventListener("preview", (e) => (out.textContent = "trying " + e.detail.hex)); // while choosing
  picker.addEventListener("commit", (e) => (out.textContent = "chose " + e.detail.hex)); // { hex, id, paletteId }
  picker.addEventListener("cancel", () => (out.textContent = "kept " + picker.current));
</script>
```

The optional Mixer is `https://cdn.jsdelivr.net/npm/pica-pica-picker@0.9.0/dist/mixer.min.js`. The files in `dist/` are minified bundles made for CDNs; with npm you import the readable sources in `src/`, and no build step is needed either way.

**With npm and a bundler** (Vite, webpack, esbuild…):

```sh
npm install pica-pica-picker
```

```js
import "pica-pica-picker"; // registers <pica-pica-picker>
import "pica-pica-picker/mixer"; // optional: adds the Mixer tab (about 15 kB gzipped, with paint mixing)
```

**With npm but no bundler:** browsers cannot resolve the bare name `pica-pica-picker` on their own. Add an import map before your module script:

```html
<script type="importmap">
  { "imports": { "pica-pica-picker": "/node_modules/pica-pica-picker/src/index.js" } }
</script>
```

Or copy `src/` into your project. TypeScript declarations and a [Custom Elements Manifest](https://github.com/webcomponents/custom-elements-manifest) (`custom-elements.json`, for editor completion) ship with the package.

**Color names:** the "≈ name" of a free color comes from the XKCD color survey list, about 12 KB gzipped. It loads on its own the first time a picker shows names; `await picker.namesReady` waits for it, and `import "pica-pica-picker/xkcd"` bundles it with your code instead.

## Palettes and swatches

```js
picker.palettes = [
  {
    id: "threads",
    name: "Threads",
    swatches: [
      { id: "dmc-310", code: "310", name: "Black", hex: "#000000" },
      { id: "dmc-321", code: "321", name: "Red", hex: "#C72B3B" },
    ],
  },
];
picker.selectedId = "dmc-321"; // opens with that swatch selected, scrolled to the centre
picker.inUse = ["dmc-310"]; // corner mark on dmc-310 in every palette
picker.chosen = [{ id: "dmc-321", paletteId: "threads" }]; // tick mark on one palette's swatch; never moves anything in the grid
```

- **`id`** is optional and defaults to the hex; **`name`** defaults to the hex too. A palette's `id` defaults to `palette-<position>` and its `name` to its id. A swatch is identified by its palette and its id, so two swatches with the same color stay separate, and the same id in two palettes names two swatches.
- **`code`** is searchable. A query of digits only also ignores leading zeros, so `1` finds `01`. Matching ignores case and surrounding spaces.
- **`colors`** is accepted as an alias for `swatches`.
- **Duplicate colors need ids.** Two swatches with the same hex and no `id` get the same default id, so they select and mark together.
- **Changing palettes:** assign `picker.palettes` again after changing a palette's swatches. The picker re-reads them on every assignment; changing the array in place without assigning shows nothing new.

## Attributes and properties

Every option can be set as an attribute (kebab-case) or a property (camelCase). Both write the same value: whichever was set last wins, and removing the attribute or assigning `undefined` restores the default. The picker never writes attributes back. Lists can be given as space-separated attributes, for example `model-options="rgb lab"`, or as arrays.

Assignments made in one go are applied together, as soon as the code that made them finishes. To read the picker's DOM after changing it, `await picker.updateComplete` first.

| Option                              | Default                      | Meaning                                                                                                                                                                                                                                                                                                                                                                                           |
| ----------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `current`                           | `#E34234`                    | Applied color. Like `<input>.value`: assigning it applies at once, fires no event, and the person may change it later. A color that is a swatch selects that swatch; writing back the color just committed keeps the swatch that was picked.                                                                                                                                                      |
| `selectedId`                        | —                            | Applied swatch by id. An id no palette has yet applies when its palette arrives. Assigned together with `current`, `selectedId` wins.                                                                                                                                                                                                                                                             |
| `palettes` _(property)_             | Basic, PICO-8, Game Boy      | `[{ id?, name?, swatches: [{ id?, name?, hex, code? }] }]`. `[]` shows no palettes; `null` brings back the built-ins.                                                                                                                                                                                                                                                                             |
| `inUse`, `chosen` _(properties)_    | `[]`                         | Marked swatches: an id marks that id in every palette, `{ id, paletteId }` marks one swatch.                                                                                                                                                                                                                                                                                                      |
| `palette`                           | —                            | The palette tab shown. Assigning one shows it; the person may switch tabs later. `null` returns to `defaultPalette`. To keep one palette, use `only`.                                                                                                                                                                                                                                             |
| `defaultPalette`                    | first                        | Starting palette, used until `palette` is assigned or the person switches tab.                                                                                                                                                                                                                                                                                                                    |
| `only`                              | —                            | Lock to one view, with no tabs: `all`, `rgb`, `lab`, `cmyk`, `okhsl`, `mixer` or a palette id.                                                                                                                                                                                                                                                                                                    |
| `showTabs`                          | `true`                       | `false` hides the tab row; the palette shown then comes from `palette`.                                                                                                                                                                                                                                                                                                                           |
| `heading`, `showHeading`            | view name, `true`            | Title text, or hide the title.                                                                                                                                                                                                                                                                                                                                                                    |
| `showHex`, `showName`               | `true`                       | Hex field and color name.                                                                                                                                                                                                                                                                                                                                                                         |
| `nameSource`                        | `xkcd`                       | Name for colors that aren't swatches: `xkcd`, `palettes` or `none`. With `none`, no "≈" name appears.                                                                                                                                                                                                                                                                                             |
| `showCompare`                       | `true`                       | Comparison chip and the lighter/darker and saturation readouts.                                                                                                                                                                                                                                                                                                                                   |
| `confirm`                           | `true`                       | `false` hides OK/Cancel; every pick fires `commit`.                                                                                                                                                                                                                                                                                                                                               |
| `touch`                             | `false`                      | 44 px controls (`--ppp-touch-size`).                                                                                                                                                                                                                                                                                                                                                              |
| `eyedropper`                        | `false`                      | Shows a pipette button that fires `eyedropper`.                                                                                                                                                                                                                                                                                                                                                   |
| `showSearch`                        | `true`                       | Name and code search.                                                                                                                                                                                                                                                                                                                                                                             |
| `sortOptions`                       | `default name hue sat light` | Sort buttons in display order. Entries can also be `{ id, label, compare(a, b) }`.                                                                                                                                                                                                                                                                                                                |
| `defaultSort`                       | `default`                    | Starting sort, used until `sort` is assigned or the person picks one. Prefix `-` for descending, e.g. `-light`. `default` is the palette's own order.                                                                                                                                                                                                                                             |
| `filterOptions`                     | `hue sat light`              | "Similar" filter buttons. `[]` hides the row.                                                                                                                                                                                                                                                                                                                                                     |
| `similarMode`                       | `filter`                     | `filter` hides non-matching swatches; `fade` keeps them in place, dimmed.                                                                                                                                                                                                                                                                                                                         |
| `defaultSimilar`                    | none                         | Similar buttons switched on at start: any of `hue`, `sat`, `light` (attribute: `default-similar="hue light"`).                                                                                                                                                                                                                                                                                    |
| `defaultTolerance`                  | `15`                         | Starting tolerance slider value (3–40). Ignored for matching while `similarBands` is set.                                                                                                                                                                                                                                                                                                         |
| `similarBands`                      | —                            | `{ lightness, hue, saturation }`, in the units set by `similarUnits`. Setting it replaces the tolerance slider.                                                                                                                                                                                                                                                                                   |
| `similarUnits`                      | `oklab`                      | `oklab`: lightness = OKLab L (0–1), saturation = chroma, hue in degrees. `okhsl`: lightness = OKHSL corrected lightness (0–1), saturation = OKHSL relative saturation (0–1), hue in turns (0–1).                                                                                                                                                                                                  |
| `similarTest` _(property)_          | —                            | `(ref, swatch, filter) => boolean` — your own similarity rule; replaces the built-in one. `ref` and `swatch` carry `hex`, `L`, `C`, `h` (OKLCH, degrees) and `okhsl: { h, s, l }` (all 0–1, hue in turns); swatches also carry `id`, `name`, `code`, `paletteId`. `filter` = `{ hue, saturation, lightness }` (which buttons are on), `tolerance`, `bands`, `units`. Search still applies on top. |
| `greyChroma`                        | `0.03`                       | OKLCH chroma below which a color counts as grey (for the hue filter and hue sort).                                                                                                                                                                                                                                                                                                                |
| `inUseMode`                         | `edit`                       | `edit` (marks + toggle), `show` (marks only) or `off`.                                                                                                                                                                                                                                                                                                                                            |
| `modelOptions`                      | `lab rgb cmyk okhsl`         | Slider sets. One set shows no switcher; `[]` or `none` shows no sliders.                                                                                                                                                                                                                                                                                                                          |
| `defaultModel`                      | `rgb`                        | Starting slider set.                                                                                                                                                                                                                                                                                                                                                                              |
| `strings` _(property)_              | English                      | Replaces any visible or ARIA text; unset keys keep the English default. Keys are typed as `PickerStrings` (defaults in `DEFAULT_STRINGS`); the Mixer adds keys starting with `mixer_`. Each slider label is its own key, e.g. `ch_rgb_g` or `ch_okhsl_l`.                                                                                                                                         |
| `theme`                             | `auto`                       | `auto` follows the page's `prefers-color-scheme`; `dark` or `light` fixes it. On a dark page that does not declare a dark color scheme, set `theme="dark"`.                                                                                                                                                                                                                                       |
| `accent`                            | `#4C8DFF`                    | Accent color (or `--ppp-accent`). A hex accent also sets a readable `--ppp-on-accent`.                                                                                                                                                                                                                                                                                                            |
| `shape`, `mixMode`, `lightnessBias` | `triangle`, `light`, `100`   | Mixer add-on settings.                                                                                                                                                                                                                                                                                                                                                                            |
| `lockCorners`, `lockPosition`       | `false`                      | Mixer: hide the corner handles; stop the shape from turning. With position locked, a color set elsewhere shows as a hollow marker where it sits on the wheel (even outside the shape), and the lightness slider takes its lightness. The shape, lock and mix buttons change the view only; they never pick a color.                                                                               |

An option given a value it does not know (for example `similar-mode="blur"`) behaves as its default and logs one console warning.

**Current values.** `current`, `selectedId`, `palette`, `sort`, `similar`, `tolerance` and `model` are what the person has chosen. Read them at any time; assign one to change it (no event fires), or assign `null` to hand it back to its `default*` option. A `default*` option changes only a setting that nobody has assigned or changed yet.

Search matches names and numbers (`01` also finds `1`). Results are ranked: exact number first, then numbers that start with what was typed, then everything else — the chosen sort order is kept inside each group.

## Events

All events are `CustomEvent`s that bubble and are `composed`, except `cancel`, which does not bubble: listen for it on the picker.

| Event                      | `detail`                                     | When                                                                                                                                                                                                                                                                                                                  |
| -------------------------- | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `preview`                  | `{ hex, id, paletteId }`                     | Every selection change, and every drag step                                                                                                                                                                                                                                                                           |
| `commit`                   | `{ hex, id, paletteId }`                     | OK or `commit()`. With `confirm="false"`: every pick, and a drag once on release.                                                                                                                                                                                                                                     |
| `cancel`                   | `{ hex, id, paletteId }` (unchanged current) | Cancel, Escape, or `cancel()`                                                                                                                                                                                                                                                                                         |
| `inusechange`              | `{ id, paletteId, hex, inUse, all }`         | A swatch is marked or unmarked (bookmark button or right-click)                                                                                                                                                                                                                                                       |
| `palettechange`            | `{ id }`                                     | Palette tab switched                                                                                                                                                                                                                                                                                                  |
| `eyedropper`               | `{}`                                         | The pipette button was pressed. Read a color from your image and set `current`.                                                                                                                                                                                                                                       |
| `shapechange`, `mixchange` | `{ shape }`, `{ mode }`                      | Mixer add-on                                                                                                                                                                                                                                                                                                          |
| `cornerschange`            | `{ corners: [{ a, r }] }`                    | Mixer: a corner was dragged. `a` = angle (degrees) and `r` = distance from the centre, 0–1. A corner's color is the wheel color under it. Corners can move anywhere in the circle, including through the centre, but stop before the outline would cross itself. Clicking the active shape button resets the corners. |
| `sortchange`               | `{ sort, key, dir }`                         | A sort button was pressed. `sort` is in `defaultSort` form, e.g. `-light`.                                                                                                                                                                                                                                            |
| `similarchange`            | `{ similar, tolerance }`                     | A Similar button was toggled, Clear turned them off, or the tolerance slider was released. `similar` is in `defaultSimilar` form, e.g. `['hue', 'light']`.                                                                                                                                                            |
| `lockchange`               | `{ lockCorners, lockPosition }`              | Mixer lock buttons                                                                                                                                                                                                                                                                                                    |

**Inside a `<dialog>`:** the picker's `cancel` event does not bubble, so it never reaches the dialog's own `cancel` listener. Escape inside the picker is not swallowed, so the dialog closes as usual; the one exception is Escape in a search field with text, which only clears the text.

`id` and `paletteId` are `null` for a color picked freely (field, sliders, hex). A typed or slid color that exactly matches a swatch keeps that swatch's id.

### Eyedropper example

```js
picker.addEventListener("eyedropper", async () => {
  if ("EyeDropper" in window) picker.current = (await new EyeDropper().open()).sRGBHex; // or sample your own canvas
});
```

## Methods and read-only properties

| Member                                             | What it does                                                                                                                      |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `commit()`                                         | Applies the color being previewed, as OK does, and fires `commit`.                                                                |
| `cancel()`                                         | Drops the preview and goes back to `current`, as Cancel does, and fires `cancel`.                                                 |
| `selected`                                         | The color being previewed: `{ hex, id, paletteId }`. It differs from `current` until the person confirms.                         |
| `colorName(hex)`                                   | The swatch name for `hex`, else "≈ nearest name" per `nameSource`; `""` when there is none, or before the XKCD names have loaded. |
| `updateComplete`                                   | A promise that resolves once the picker's DOM reflects every assignment made so far.                                              |
| `namesReady`                                       | A promise that resolves once the XKCD names have loaded and are shown (at once for the other name sources).                       |
| `sort`, `similar`, `tolerance`, `model`, `palette` | The person's current choices; see "Current values" above.                                                                         |

## Keyboard

| Where                                        | Keys                                                                                                                       |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Tabs, sort buttons, Mixer shapes and mixing  | One tab stop per group. Arrows move focus, Enter or Space activates.                                                       |
| Color field (`role="slider"`)                | ←/→ saturation, ↑/↓ brightness by 1%. Hold Shift for 10%. Home/End.                                                        |
| Hue bar, every slider                        | Arrows, Home, End (native range inputs)                                                                                    |
| Swatch grid (`role="listbox"`, one tab stop) | Arrows move, Home/End, Enter or Space picks; Enter on the swatch already picked confirms it                                |
| Hex field                                    | Enter applies the color and confirms. Text that is not a color stays, marked "Not a color".                                |
| Anywhere                                     | Ctrl+Enter (⌘+Enter) confirms. Escape cancels (when `confirm` is on); in a search field with text it clears the text first |
| Mixer field                                  | Arrows move the point; PageUp/PageDown turn the ring                                                                       |
| Mixer corner handles (`role="slider"`)       | Arrows move that corner; hold Shift for bigger steps                                                                       |

## Layout

The picker's size doesn't change when the selection, the search or the filters change. The name line, the count and the readouts keep their space, and the grid has a fixed height (`--ppp-grid-height`) and scrolls inside itself. The grid only builds the rows in view and reuses their cells as you scroll, sort or search, so a palette of 10,000 swatches keeps about 300 elements in the picker. Option changes update only the part of the picker they affect.

Minimum width: 240 px, or 300 px with `touch`.

## Browser support

Current Chrome, Edge, Firefox and Safari; every change is tested in Chromium, Firefox and WebKit. Full support starts at Chrome and Edge 125, Firefox 126 and Safari 17.4, which have CSS custom states (`:state()`). Down to Chrome and Edge 111, Firefox 113 and Safari 16.4 the picker works with its light theme and compact controls only: `theme` and `touch` have no effect there.

Sizes, gzipped, from the CDN build: the picker 30 kB, the Mixer 15 kB more, the XKCD names 12 kB when first shown.

## Theming

The picker has a dark and a light theme, chosen by `theme` (`auto` by default, following `prefers-color-scheme`). Both meet WCAG AA contrast for text (4.5:1) and controls (3:1). In Windows high-contrast (forced colors) mode, swatches and color surfaces keep their real colors.

Set these CSS variables on the element to adjust either theme. Colors default per theme; sizes are the same in both.

| Variable             | Dark                   | Light             | Used for                                     |
| -------------------- | ---------------------- | ----------------- | -------------------------------------------- |
| `--ppp-bg`           | `#26272D`              | `#FFFFFF`         | Background                                   |
| `--ppp-bg-sunken`    | `#1B1C20`              | `#F1F2F5`         | Grid and input backgrounds                   |
| `--ppp-button`       | `#2F3037`              | `#F6F7F9`         | Buttons                                      |
| `--ppp-button-text`  | `#E6E6EA`              | `#1F2024`         | Button text and icons                        |
| `--ppp-text`         | `#E6E6EA`              | `#1F2024`         | Text                                         |
| `--ppp-muted`        | `#A3A3AE`              | `#5D606B`         | Labels and readouts                          |
| `--ppp-border`       | `#777883`              | `#868994`         | Control borders                              |
| `--ppp-rule`         | `#3A3B42`              | `#DCDDE2`         | Dividers                                     |
| `--ppp-selected`     | `#3F4049`              | `#E3E5EA`         | The selected tab                             |
| `--ppp-accent`       | `#4C8DFF`              | `#2563EB`         | Pressed buttons, OK, the selected tab's line |
| `--ppp-on-accent`    | `#0B1020`              | `#FFFFFF`         | Text on the accent                           |
| `--ppp-warn`         | `#F5A524`              | `#9A5700`         | "Not a color", out-of-gamut notes            |
| `--ppp-cell-edge`    | `rgba(255,255,255,.1)` | `rgba(0,0,0,.14)` | Swatch and chip outlines                     |
| `--ppp-focus`        | the accent             | the accent        | Focus ring                                   |
| `--ppp-control-size` | `22px`                 | `22px`            | Button and field height                      |
| `--ppp-cell-size`    | `20px`                 | `20px`            | Swatch size                                  |
| `--ppp-touch-size`   | `44px`                 | `44px`            | Control and swatch size with `touch`         |
| `--ppp-grid-height`  | `110px`                | `110px`           | Swatch grid height                           |

A light theme in your own colors: fix the theme, then override what differs. Keep text at 4.5:1 against its background and control edges at 3:1.

```css
pica-pica-picker {
  --ppp-bg: #fffaf2;
  --ppp-bg-sunken: #f4ecdf;
  --ppp-button: #fbf4e9;
  --ppp-accent: #b4451f; /* or the accent attribute, which also picks a readable --ppp-on-accent */
}
```

```html
<pica-pica-picker theme="light"></pica-pica-picker>
```

## Remembering the user's sort and Similar buttons

`sort`, `similar` and `tolerance` give the current choice at any time, and can be assigned to restore it.

```js
const saved = JSON.parse(localStorage.getItem("pickerView") || "{}");
if (saved.sort) picker.sort = saved.sort;
if (saved.similar) picker.similar = saved.similar;
if (saved.tolerance) picker.tolerance = saved.tolerance;
const save = () =>
  localStorage.setItem("pickerView", JSON.stringify({ sort: picker.sort, similar: picker.similar, tolerance: picker.tolerance }));
picker.addEventListener("sortchange", save);
picker.addEventListener("similarchange", save);
```

## Frameworks

**React 19** passes properties and custom events directly:

```jsx
<pica-pica-picker current={color} palettes={palettes} confirm={false} oncommit={(e) => setColor(e.detail.hex)} />
```

For TypeScript, `import type {} from "pica-pica-picker/react"` once to type the tag, its properties and its `on<event>` handlers (event props are lower case, as React 19 passes them on: `oncommit`, `onpreview`).

In React 18, use a `ref`: set `el.palettes` and call `el.addEventListener('commit', …)` in an effect.

**Vue:** `<pica-pica-picker :current="c" :palettes="p" @commit="c = $event.detail.hex" />`. Mark the tag as a custom element with `compilerOptions.isCustomElement`.

## Color math

The math is exported from `pica-pica-picker/color`:

- **Comparison, sort, similarity and nearest name** use **OKLab/OKLCH**. Lighter/darker is ΔL in points (0–100). Saturation is the relative change in chroma.
- **Sliders:**
  - CIELAB (D65), which is clamped and flagged when it falls outside sRGB
  - RGB 0–255
  - CMYK %, simple device CMYK with no profile
  - **OKHSL** (Ottosson)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup and tests, and [SECURITY.md](SECURITY.md) to report a vulnerability. `tests/fixture.html` provides a `window.mount(attrs, props)` helper you can reuse in your own tests.

## Configurator and examples

The configurator is published at <https://yunniko.github.io/pica-pica-picker/>. Every option is a form field; the page shows the live picker, its events, and the HTML and JavaScript to copy. "Copy link" saves the settings in the URL.

Locally: `npm run serve` and open <http://localhost:4173/demo/> (configurator) or `/demo/examples.html`.

## Licence

MIT. See `LICENSE` and `THIRD_PARTY_NOTICES.md`: andrsrxn/icons (MIT), spectral.js (MIT, Mixer only), Okhsl (MIT), XKCD color names (CC0). The magpie illustration on the configurator page was generated with Google Gemini and is not covered by the MIT licence.
