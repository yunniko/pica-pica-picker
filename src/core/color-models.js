// Slider specifications for the four colour models of the "All colors" view.
import { hexToRgb, rgbToHex, hexToLab, labToRgb, okhslToRgb, cmykToRgb } from "../color.js";

/** @typedef {{ hex: string, id: string | null, paletteId: string | null }} Anchor */
/**
 * What a slider change resolves to. `anchored`: the identity in `opts` is final; otherwise the
 * caller adds the identity of a swatch with the same hex.
 * @typedef {{ hex: string, opts: { id?: string | null, paletteId?: string | null, lab?: number[], okhsl?: number[], cmyk?: number[] }, anchored?: boolean }} Resolved
 */
/**
 * @typedef {object} SliderSpec
 * @property {number[]} vals current channel values
 * @property {[number, number][]} ranges per channel
 * @property {(v: number[]) => number[]} toRgb channel values → unclamped sRGB 0–255
 * @property {number} samples gradient stops per track
 * @property {boolean} [round] show rounded values
 * @property {(v: number[]) => Resolved} resolve
 */
/**
 * @typedef {object} ModelState
 * @property {string} sel
 * @property {number[]} lab rounded Lab of `sel`
 * @property {number[] | null} labRaw Lab values the person set (may be outside sRGB)
 * @property {Anchor | null} labAnchor the colour the Lab sliders started from
 * @property {number[]} okhsl
 * @property {number[]} cmyk
 */

/**
 * @param {string | null} model
 * @param {ModelState} s
 * @returns {SliderSpec | null}
 */
export function sliderSpec(model, s) {
  if (model === "rgb")
    return {
      vals: hexToRgb(s.sel),
      ranges: [
        [0, 255],
        [0, 255],
        [0, 255],
      ],
      toRgb: (v) => v,
      samples: 2,
      resolve: (v) => ({ hex: rgbToHex(v), opts: {} }),
    };
  if (model === "lab")
    return {
      vals: s.labRaw || s.lab,
      ranges: [
        [0, 100],
        [-128, 127],
        [-128, 127],
      ],
      toRgb: (v) => labToRgb(v[0], v[1], v[2]),
      samples: 9,
      // Lab sliders show rounded values; returning to them must give back the colour they came from.
      resolve: (v) => {
        const a = s.labAnchor;
        if (a && hexToLab(a.hex).every((x, i) => x === v[i]))
          return { hex: a.hex, opts: { id: a.id, paletteId: a.paletteId }, anchored: true };
        return { hex: rgbToHex(labToRgb(v[0], v[1], v[2])), opts: { lab: v } };
      },
    };
  if (model === "okhsl")
    return {
      vals: s.okhsl,
      ranges: [
        [0, 360],
        [0, 100],
        [0, 100],
      ],
      toRgb: (v) => okhslToRgb(v[0], v[1], v[2]),
      samples: 13,
      round: true,
      resolve: (v) => ({ hex: rgbToHex(okhslToRgb(v[0], v[1], v[2])), opts: { okhsl: v } }),
    };
  if (model === "cmyk")
    return {
      vals: s.cmyk,
      ranges: [
        [0, 100],
        [0, 100],
        [0, 100],
        [0, 100],
      ],
      toRgb: (v) => cmykToRgb(v[0], v[1], v[2], v[3]),
      samples: 2,
      resolve: (v) => ({ hex: rgbToHex(cmykToRgb(v[0], v[1], v[2], v[3])), opts: { cmyk: v } }),
    };
  return null;
}

/** Short channel labels per model. @type {Record<string, string[]>} */
export const CHANNELS = { rgb: ["R", "G", "B"], lab: ["L", "a", "b"], cmyk: ["C", "M", "Y", "K"], okhsl: ["H", "S", "L"] };
