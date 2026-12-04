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
 * The one place markup is written into the DOM. Every string in `html` went through esc() or icon();
 * the rest is numbers, hex colours and fixed ids.
 * @param {Element | ShadowRoot} el
 * @param {string} html
 */
export const setHtml = (el, html) => {
  el.innerHTML = html; // eslint-disable-line no-unsanitized/property -- see the contract above
};

/**
 * @param {number} v
 * @param {number} lo
 * @param {number} hi
 */
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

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
