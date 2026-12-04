// Compile-only checks for the string keys and palette shapes (D017). Run: npm run test:types.
import { PicaPicaPicker, DEFAULT_STRINGS, type PickerStrings, type Palette, type ResolvedSwatch } from "pica-pica-picker";
import "pica-pica-picker/mixer";

const el: PicaPicaPicker = document.createElement("pica-pica-picker");
el.strings = { ok: "Použít", ch_rgb_g: "Vert" };
el.strings = { mixer_field: "Míchání" }; // the Mixer adds its keys
el.strings = null;
// @ts-expect-error not a string key
el.strings = { okay: "Použít" };
// @ts-expect-error the packed 0.8 form is read at run time until 0.10, but no longer typed
el.strings = { ch_rgb: "R|G|B" };
const all: PickerStrings = el.strings;
const ok: string = all.ok;
const dflt: string = DEFAULT_STRINGS.ch_okhsl_h;
// @ts-expect-error the defaults are read-only
DEFAULT_STRINGS.ok = "x";

// id and name are optional and default sensibly
const minimal: Palette = { swatches: [{ hex: "#123456" }] };
el.palettes = [minimal];

el.sortOptions = [
  "hue",
  { id: "warm", label: "Warmth", compare: (a: ResolvedSwatch, b: ResolvedSwatch) => b.okhsl.s - a.okhsl.s || a.L - b.L },
];

export { ok, dflt };
