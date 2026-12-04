# Changelog

All notable changes to `pica-pica-picker`. Versions follow [semantic versioning](https://semver.org/); before 1.0, a minor version may change the API.

## Unreleased

### Added

- `oklabToRgb(L, a, b)` in `pica-pica-picker/color`.

### Fixed

- Mixer: releasing the pointer right after a move no longer drops that last move, so the final shape, colour and commit match where you let go.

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
