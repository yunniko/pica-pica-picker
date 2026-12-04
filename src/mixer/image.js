// The Mixer's shape image: hue and relative saturation per pixel (cached by the caller), then painted
// at the current lightness. In light mode the mix is rotation-invariant, so the grid is computed at
// rotation 0 and the rotation is added while painting (D014).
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

const D2R = Math.PI / 180;
/** @param {number} x linear-light channel → sRGB 0–255, clamped */
const enc = (x) => (x <= 0 ? 0 : x >= 1 ? 255 : 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055));

/**
 * Write RGBA pixels for a `mixGrid` result at OKLab lightness L, hues turned by `dphi` degrees. Pixels
 * outside the disc are left as they are. No allocation per pixel.
 * @param {Uint8ClampedArray} d image data, w×w×4
 * @param {Float32Array} hs
 * @param {number} w
 * @param {number} L
 * @param {number} [dphi]
 */
export function paintPixels(d, hs, w, L, dphi = 0) {
  for (let q = 0; q < w * w; q++) {
    const h0 = hs[q * 2];
    if (h0 < 0) continue;
    const h = h0 + dphi,
      C = hs[q * 2 + 1] * cmFast(L, h),
      a = C * Math.cos(h * D2R),
      b = C * Math.sin(h * D2R);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3,
      m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3,
      s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3,
      o = q * 4;
    d[o] = enc(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
    d[o + 1] = enc(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
    d[o + 2] = enc(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
    d[o + 3] = 255;
  }
}
