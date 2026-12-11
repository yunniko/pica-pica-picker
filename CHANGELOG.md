# Changelog

All notable changes to `pica-pica-picker`. Versions follow [semantic versioning](https://semver.org/); before 1.0, a minor version may change the API.

## Unreleased

### Fixed

- On a phone, swiping up or down over the colour field, a slider or the Mixer scrolls the page instead of changing the colour. A tap still picks, a sideways drag still drags, and holding a finger still for a moment drags in any direction. A mouse or pen drags at once, as before.

## 0.9.0 — 2026-12-04

The picker now holds its settings like a native form control. **This release changes the API**; [docs/migrating-to-0.9.md](docs/migrating-to-0.9.md) lists every change and what to do.

### Changed

- An attribute and its property are one value: whichever was written last wins, and removing the attribute or assigning `undefined` restores the default. The picker no longer writes `theme` or `touch` attributes on itself; style it with `:state(dark)`, `:state(light)` and `:state(touch)`.
- `current`, `selectedId`, `palette`, `sort`, `similar`, `tolerance` and `model` behave like `<input>.value`: assigning one applies it and fires no event, the person may change it later, and `null` hands it back to its `default*` option. `sort`, `similar` and `tolerance` can now be assigned. A `default*` option no longer overrides what the person has chosen.
- `palette` no longer locks the tab: the person can switch palettes. Use `only` to keep one.
- `palettes = []` shows no palettes; `null` brings back the built-ins.
- `inUse` and `chosen` also accept `{ id, paletteId }` to mark one palette's swatch, and a swatch the person marks is reported that way. Unmarking a swatch that a bare id marked keeps the id marked in the other palettes.
- When `selectedId` and `current` are assigned together, `selectedId` wins, in either order. An id no palette has yet applies when its palette arrives.
- `cancel` no longer bubbles; listen for it on the picker.
- Each slider label is its own `strings` key (`ch_rgb_g`, `ch_okhsl_l`…). The packed 0.8 keys (`ch_rgb: "R|G|B"`) still work with a warning until 0.10.
- The XKCD colour names load on their own the first time a picker shows names, so pages that never show them no longer download them.
- `rgbToHex` throws a `TypeError` unless it is given three channels.

### Removed

- The `Mixer` export and `registerMixer`. `import "pica-pica-picker/mixer"` still adds the Mixer tab.

### Added

- `updateComplete`: resolves once the picker's DOM shows every change made so far.
- `namesReady`: resolves once colour names can be shown. `pica-pica-picker/xkcd` bundles the names instead of loading them later.
- Minified bundles for CDNs in `dist/` (`dist/index.min.js`, `dist/mixer.min.js`).
- `custom-elements.json`, for editor completion of the tag's attributes, properties, events and CSS variables.
- TypeScript: `PickerStrings` types every `strings` key; `pica-pica-picker/react` types the tag for React 19; `ResolvedSwatch` has `okhsl`; `id` and `name` are optional on palettes and swatches.

### Fixed

- At 300 px and narrower, the OK and Cancel buttons move to their own line, so the compare readouts are never cut off, whatever the font.
- Moving a slider while the picker redraws for another reason no longer undoes the move.

## 0.8.0 — 2026-12-04

Rendering, accessibility and theming. No API is removed; behaviour that changed is listed under "Changed".

### Added

- `theme` option: `auto` (default, follows `prefers-color-scheme`), `dark` or `light`. Both themes meet WCAG AA contrast, and every color comes from a `--ppp-*` token, including button text and the selected tab.
- Windows high-contrast (forced colors) mode keeps swatches and color surfaces in their real colors.
- Keyboard: Ctrl+Enter (⌘+Enter) confirms from anywhere; Enter in the hex field confirms; Enter on the swatch already picked confirms it. Tabs, sort buttons and the Mixer's shape and mixing buttons are each one tab stop, moved with the arrow keys.
- The hex field keeps text that is not a color and marks it "Not a color" instead of silently reverting.
- An option set to a value it does not know logs one console warning and behaves as its default.
- A hex `accent` also sets a readable `--ppp-on-accent`.
- Mixer: corner handles can be focused and moved with the arrow keys; the lightness slider reads as a percentage; all Mixer text can be replaced through `strings` (keys starting with `mixer_`).
- `oklabToRgb(L, a, b)` and `maxChroma(L, h)` in `pica-pica-picker/color`.

### Changed

- **The default theme is `auto`.** A picker on a dark page in a browser set to light mode now shows the light theme; set `theme="dark"` to keep the 0.7 look.
- Escape is no longer swallowed by the picker, so a `<dialog>` around it closes too. Escape in a search field with text still only clears the text.
- The Mixer's shape, lock and mix buttons change the view only and no longer pick a color.
- The swatch grid builds only the rows in view and reuses their cells; option changes update only the part of the picker they affect. At 10,000 swatches the picker holds about 300 elements instead of 50,000, and a sort or option change no longer rebuilds the picker.

### Fixed

- Mixer: releasing the pointer right after a move no longer drops that last move, so the final shape, color and commit match where you let go.
- Mixer: the gamut boundary is computed exactly; dark blues no longer show chroma sRGB cannot hold. Opening the Mixer no longer blocks for over 100 ms, turning the shape in light mode reuses the image, dragging paints at half resolution, and the paint-mixing cache, shared by every picker on the page, is bounded.
- Narrow widths: no control overflows at 240 px, or at 300 px with `touch`, and the compare readouts show in full.
- Naming colors from palettes (`nameSource="palettes"`) and finding a swatch by hex no longer convert or scan every swatch on each move.

## 0.7.1 — 2026-12-04

### Fixed

- Writing `current` back with the colour the picker just committed (as frameworks do) no longer drops the swatch that was picked. A colour that matches a swatch now selects that swatch, both when set and from the `current` attribute at start.
- With `confirm="false"`, picking a swatch now sends `preview` before `commit`, as documented.
- An empty numeric attribute, such as `grey-chroma=""`, now uses the default instead of 0.
- The hex field accepts three-digit colours like `#abc` on Enter or when it loses focus.
- The Lab "out of gamut" warning no longer appears for ordinary colours, and nudging a Lab slider and back returns the colour you started from.
- Removing the picker during a colour-field or Mixer drag no longer runs a queued update afterwards.
- Malformed palettes (a missing entry, a swatch without a valid hex, swatches that are not a list) are skipped with a console warning instead of breaking the picker. A swatch id that no longer exists after `palettes` changes is dropped, and a repeated palette id gets its position appended so each tab stays separate.
- TypeScript: `pica-pica-picker/color` and `pica-pica-picker/palettes` now have their own declarations.

### Documentation

- The README's first example runs in a plain HTML page as pasted, and explains import maps for using npm without a bundler.
- The configurator's generated code runs as pasted: it includes an import map, defines the example palette it uses, and escapes attribute values.
- The note on `<dialog>` now describes what the `cancel` event and Escape actually do.

## 0.7.0 — 2026-12-03

First public release, renamed from `pixel-color-picker` 0.6.0. See the [pre-release code review](https://github.com/yunniko/pica-pica-picker/blob/main/docs/reviews/2026-12-03-code-review.md) for the fixes made before release.
