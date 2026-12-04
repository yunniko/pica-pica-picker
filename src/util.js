// Small helpers shared by the element, its views and the Mixer.

/**
 * Escape text for an HTML attribute or text node.
 * @param {unknown} s
 * @returns {string}
 */
export const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => /** @type {Record<string, string>} */ ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );

/**
 * @param {number} v
 * @param {number} lo
 * @param {number} hi
 */
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * An angle in degrees, wrapped into 0–360.
 * @param {number} d
 */
export const wrapDeg = (d) => ((d % 360) + 360) % 360;

/**
 * Shortest distance between two hues in degrees (0–180).
 * @param {number} a
 * @param {number} b
 */
export const hueDist = (a, b) => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};

/**
 * "0042" → "42"; keeps a lone "0".
 * @param {string} s
 */
export const stripZeros = (s) => s.replace(/^0+(?=.)/, "");
