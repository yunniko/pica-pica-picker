// Mixer colour mixing: like light (hue vectors averaged, toward grey) or like paint (Kubelka–Munk
// through spectral.js, with one pigment per hue at equal tinting strength).
import spectral from "../vendor/spectral.js";
import { maxChroma } from "../color.js";
import { cmFast, relToHex } from "./gamut.js";
import { polyWeights } from "./geometry.js";

/** @typedef {import("../vendor/spectral.js").Color} SpectralColor */
/** @typedef {import("./geometry.js").Corner} Corner */

/** @type {Record<number, SpectralColor>} */
const PIG = {};
/** @param {number} h */
function pigment(h) {
  const key = ((Math.round(h) % 360) + 360) % 360;
  if (!PIG[key]) {
    let lo = 0.25,
      hi = 0.99;
    for (let i = 0; i < 28; i++) {
      const m1 = lo + (hi - lo) / 3,
        m2 = hi - (hi - lo) / 3;
      maxChroma(m1, key) < maxChroma(m2, key) ? (lo = m1) : (hi = m2);
    }
    // 92% of max chroma: exact sRGB primaries sit on kinks of the spectral model
    const col = new spectral.Color(relToHex(key, 0.92, (lo + hi) / 2));
    col.tintingStrength = 1 / Math.sqrt(col.luminance); // equal strength: light pigments shouldn't swamp dark ones
    PIG[key] = col;
  }
  return PIG[key];
}
/** @type {SpectralColor | null} */
let CENTER = null;
function centerPigment() {
  if (!CENTER) {
    CENTER = spectral.mix(...Array.from({ length: 12 }, (_, i) => /** @type {[SpectralColor, number]} */ ([pigment(i * 30), 1])));
    CENTER.tintingStrength = 1 / Math.sqrt(CENTER.luminance);
  }
  return CENTER;
}
/**
 * Pulled-in corner pigments, oldest dropped first. The cap holds every hue × distance a full hexagon
 * reshape touches (6 corners × 41 distances = 246); unbounded it reached 15 MB (D014).
 */
export const CPIG_CAP = 256;
/** @type {Map<string, SpectralColor>} */
const CPIG = new Map();
/** Drop the cached corner pigments (the base pigments are bounded at 360 and kept). */
export const clearPigmentCache = () => CPIG.clear();
// a corner pulled inward mixes its pigment toward the neutral
/** @param {number} h @param {number} r */
function cornerPigment(h, r) {
  if (r >= 0.995) return pigment(h);
  // Mix at the quantised distance the cache is keyed on, so a state always gives the same colour.
  const rq = Math.round(r * 40) / 40;
  const key = (((Math.round(h) % 360) + 360) % 360) + "|" + Math.round(r * 40);
  let col = CPIG.get(key);
  if (!col) {
    col = spectral.mix([pigment(h), rq], [centerPigment(), 1 - rq]);
    col.tintingStrength = 1 / Math.sqrt(col.luminance);
    if (CPIG.size >= CPIG_CAP) CPIG.delete(/** @type {string} */ (CPIG.keys().next().value));
    CPIG.set(key, col);
  }
  return col;
}
/** Number of cached corner pigments (for tests). */
export const pigmentCacheSize = () => CPIG.size;

/**
 * Hue and relative saturation of the colour at a point of the shape.
 * @param {{ phi: number, x: number, y: number }} tri rotation in degrees and the point on the unit disc
 * @param {Corner[] | null} corners null for the circle
 * @param {string} mode "light" or "paint"
 */
export function mixHS(tri, corners, mode) {
  const c = polyWeights(tri.x, tri.y, corners),
    u = (/** @type {number} */ h) => [Math.cos((h * Math.PI) / 180), Math.sin((h * Math.PI) / 180)];
  const hues = corners ? corners.map((k) => tri.phi + k.a) : [tri.phi + /** @type {number} */ (c.ang)];
  const sats = corners ? corners.map((k) => k.r) : [1];
  const ws = corners ? /** @type {number[]} */ (c.w) : [/** @type {number} */ (c.r)];
  if (mode !== "paint") {
    let vx = 0,
      vy = 0;
    hues.forEach((h, i) => {
      const p = u(h);
      vx += ws[i] * sats[i] * p[0];
      vy += ws[i] * sats[i] * p[1];
    });
    const s = Math.min(1, Math.hypot(vx, vy));
    let h = (Math.atan2(vy, vx) * 180) / Math.PI;
    if (h < 0) h += 360;
    return { h: s < 1e-6 ? tri.phi : h, s };
  }
  /** @type {[SpectralColor, number][]} */
  const parts = [];
  hues.forEach((h, i) => {
    if (ws[i] > 1e-4) parts.push([cornerPigment(h, sats[i]), ws[i]]);
  });
  if (!corners && /** @type {number} */ (c.r) < 1 - 1e-4) parts.push([centerPigment(), 1 - /** @type {number} */ (c.r)]);
  const lab = spectral.mix(...parts).OKLab,
    C = Math.hypot(lab[1], lab[2]);
  let h = (Math.atan2(lab[2], lab[1]) * 180) / Math.PI;
  if (h < 0) h += 360;
  const cm = cmFast(lab[0], h);
  return { h: C < 1e-4 ? tri.phi : h, s: cm > 1e-5 ? Math.min(1, C / cm) : 0 };
}
