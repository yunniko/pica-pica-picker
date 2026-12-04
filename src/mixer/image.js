// The Mixer's shape image: hue and relative saturation per pixel (cached by the caller while shape,
// rotation and mode stay), then painted at the current lightness.
import { oklabToRgb } from "../color.js";
import { cmFast } from "./gamut.js";
import { mixHS } from "./pigments.js";

/**
 * Hue and saturation for each pixel of a w×w image of the unit disc; -1 outside it.
 * @param {number} phi rotation in degrees
 * @param {{ a: number, r: number }[] | null} corners null for the circle
 * @param {string} mode "light" or "paint"
 * @param {number} w
 * @returns {Float32Array} pairs [h, s] per pixel
 */
export function mixGrid(phi, corners, mode, w) {
  const hs = new Float32Array(w * w * 2).fill(-1);
  for (let py = 0; py < w; py++)
    for (let px = 0; px < w; px++) {
      const x = ((px + 0.5) / w) * 2 - 1,
        y = ((py + 0.5) / w) * 2 - 1;
      if (x * x + y * y > 1.1) continue;
      const m = mixHS({ phi, x, y }, corners, mode),
        o = (py * w + px) * 2;
      hs[o] = m.h;
      hs[o + 1] = m.s;
    }
  return hs;
}

/**
 * Write RGBA pixels for a `mixGrid` result at OKLab lightness L; pixels outside the disc are left as they are.
 * @param {Uint8ClampedArray} d image data, w×w×4
 * @param {Float32Array} hs
 * @param {number} w
 * @param {number} L
 */
export function paintPixels(d, hs, w, L) {
  for (let q = 0; q < w * w; q++) {
    const h = hs[q * 2];
    if (h < 0) continue;
    const C = hs[q * 2 + 1] * cmFast(L, h),
      r = (h * Math.PI) / 180,
      rgb = oklabToRgb(L, C * Math.cos(r), C * Math.sin(r)),
      o = q * 4;
    d[o] = rgb[0];
    d[o + 1] = rgb[1];
    d[o + 2] = rgb[2];
    d[o + 3] = 255;
  }
}
