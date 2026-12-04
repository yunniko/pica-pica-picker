// Compile-only check that each published subpath resolves to its own declarations (npm run test:types).
import { PicaPicaPicker, BASIC as BASIC_ROOT, normalizeHex as normRoot } from "pica-pica-picker";
import { hexToLab, isInGamut, normalizeHex } from "pica-pica-picker/color";
import { BASIC, DEFAULT_PALETTES, type Palette } from "pica-pica-picker/palettes";
import { Mixer } from "pica-pica-picker/mixer";

const lab: [number, number, number] = hexToLab("#E34234");
const ok: boolean = isInGamut([0, 0, 0]);
const hex: string | null = normalizeHex("#abc") ?? normRoot("#abc");
const pals: Palette[] = [BASIC, BASIC_ROOT, ...DEFAULT_PALETTES];
const el: PicaPicaPicker = document.createElement("pica-pica-picker");
el.palettes = pals;
type M = typeof Mixer;
// @ts-expect-error the colour module has no element class
import type { PicaPicaPicker as Wrong } from "pica-pica-picker/color";
export type { M, Wrong };
export { lab, ok, hex };
