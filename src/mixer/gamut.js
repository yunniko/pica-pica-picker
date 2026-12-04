// Mixer gamut helpers: hue / relative-saturation / lightness coordinates where saturation 1 is the
// most chroma sRGB holds at that lightness and hue, and the lightness slider's distribution.
import { hexToOklab, oklabToRgb, rgbToHex, isInGamut } from "../color.js";
import { clamp } from "../util.js";

/**
 * Largest OKLab chroma sRGB holds at lightness L and hue h (degrees).
 * @param {number} L
 * @param {number} h
 */
export function cmax(L, h) {
  if (L <= 0.0001 || L >= 0.9999) return 0;
  const r = (h * Math.PI) / 180,
    c = Math.cos(r),
    sn = Math.sin(r);
  let lo = 0,
    hi = 0.4;
  for (let i = 0; i < 18; i++) {
    const m = (lo + hi) / 2;
    isInGamut(oklabToRgb(L, m * c, m * sn)) ? (lo = m) : (hi = m);
  }
  return lo;
}
/** @type {Float32Array | null} */
let CM = null;
/**
 * `cmax` from a lookup table, interpolated.
 * @param {number} L
 * @param {number} h
 */
export function cmFast(L, h) {
  if (!CM) {
    CM = new Float32Array(51 * 360);
    for (let i = 0; i <= 50; i++) for (let j = 0; j < 360; j++) CM[i * 360 + j] = cmax(i / 50, j);
  }
  const li = clamp(L * 50, 0, 50),
    i0 = Math.min(49, Math.floor(li)),
    fl = li - i0;
  const hh = ((h % 360) + 360) % 360,
    j0 = Math.floor(hh) % 360,
    j1 = (j0 + 1) % 360,
    fh = hh - Math.floor(hh);
  /** @param {number} i @param {number} j */
  const at = (i, j) => /** @type {Float32Array} */ (CM)[i * 360 + j];
  return (at(i0, j0) * (1 - fh) + at(i0, j1) * fh) * (1 - fl) + (at(i0 + 1, j0) * (1 - fh) + at(i0 + 1, j1) * fh) * fl;
}
/** @param {number} h @param {number} s @param {number} l */
export const relToHex = (h, s, l) => {
  const C = s * cmFast(l, h),
    r = (h * Math.PI) / 180;
  return rgbToHex(oklabToRgb(l, C * Math.cos(r), C * Math.sin(r)));
};
/**
 * @param {string} hex
 * @param {number} [prevH]
 */
export function hexToRel(hex, prevH) {
  const { L, a, b } = hexToOklab(hex),
    C = Math.hypot(a, b);
  let h = (Math.atan2(b, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  const cm = cmFast(L, h),
    s = cm > 1e-5 ? Math.min(1, C / cm) : 0;
  return { h: s < 0.01 && prevH != null ? prevH : h, s, l: L };
}
// lightness distribution: blend of linear and smootherstep, k = 0–1
/** @param {number} v @param {number} k */
export const warpPos = (v, k) => (1 - k) * v + k * (v * v * v * (v * (v * 6 - 15) + 10));
/** @param {number} t @param {number} k */
export function warpVal(t, k) {
  let lo = 0,
    hi = 1;
  for (let i = 0; i < 22; i++) {
    const m = (lo + hi) / 2;
    warpPos(m, k) < t ? (lo = m) : (hi = m);
  }
  return (lo + hi) / 2;
}
