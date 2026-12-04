// Compile-only check that each published subpath resolves to its own declarations (npm run test:types).
import { PicaPicaPicker, BASIC as BASIC_ROOT, normalizeHex as normRoot } from "pica-pica-picker";
import { hexToLab, isInGamut, normalizeHex } from "pica-pica-picker/color";
import { BASIC, DEFAULT_PALETTES, type Palette } from "pica-pica-picker/palettes";
import "pica-pica-picker/mixer";
import "pica-pica-picker/xkcd";
// @ts-expect-error the Mixer add-on exports nothing (D014)
import { Mixer } from "pica-pica-picker/mixer";

const lab: [number, number, number] = hexToLab("#E34234");
const ok: boolean = isInGamut([0, 0, 0]);
const hex: string | null = normalizeHex("#abc") ?? normRoot("#abc");
const pals: Palette[] = [BASIC, BASIC_ROOT, ...DEFAULT_PALETTES];
const el: PicaPicaPicker = document.createElement("pica-pica-picker");
el.palettes = pals;
el.palettes = null; // the built-ins again (D010)
el.palette = null;
el.sort = "-hue";
el.similar = ["hue"];
el.tolerance = 20;
el.model = "okhsl";
el.inUse = ["red", { id: "red", paletteId: "basic" }];
const done: Promise<void> = el.updateComplete;
// @ts-expect-error registering a Mixer is internal (D014)
PicaPicaPicker.registerMixer;
type M = typeof Mixer;
// @ts-expect-error the colour module has no element class
import type { PicaPicaPicker as Wrong } from "pica-pica-picker/color";
export type { M, Wrong };
export { lab, ok, hex, done };
const names: Promise<void> = el.namesReady;
// @ts-expect-error namesReady is read-only
el.namesReady = names;
