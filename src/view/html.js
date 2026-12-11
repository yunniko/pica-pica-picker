// Markup is built only with the `html` tag: every interpolated value is escaped unless it is a `Raw`
// (an icon, or markup the tag already built). `setHtml` accepts nothing else, so an unescaped string
// cannot reach the DOM by accident.
import { esc } from "../util.js";
import { ICONS } from "../icons.js";

/** Markup that is already safe. */
export class Raw {
  /** @param {string} s */
  constructor(s) {
    this.s = s;
  }
}

/** @param {unknown} v @returns {string} */
const part = (v) => (v instanceof Raw ? v.s : Array.isArray(v) ? v.map(part).join("") : v == null || v === false ? "" : esc(v));

/**
 * Tagged template: html`<b title="${name}">${ico("close")}</b>`. Arrays are joined; null, undefined and
 * false render nothing.
 * @param {TemplateStringsArray} strings
 * @param {...unknown} vals
 * @returns {Raw}
 */
export function html(strings, ...vals) {
  let out = strings[0];
  for (let i = 0; i < vals.length; i++) out += part(vals[i]) + strings[i + 1];
  return new Raw(out);
}

/**
 * An icon as trusted markup. The Mixer passes its own set (D013), so its icons ship only with it.
 * @param {string} name
 * @param {string} [cls]
 * @param {Record<string, string>} [set]
 */
export const ico = (name, cls = "", set = ICONS) =>
  new Raw(
    // the fill and stroke style every icon element shares, left out of the tables (D022)
    `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" aria-hidden="true" focusable="false">${set[name] ?? ""}</svg>`
  );

/**
 * The closest element matching `sel` from an event's target (delegated listeners).
 * @param {Event} e
 * @param {string} sel
 * @returns {HTMLElement | null}
 */
export const hit = (e, sel) => (e.target instanceof Element ? /** @type {HTMLElement | null} */ (e.target.closest(sel)) : null);

/**
 * Write markup only when it differs from what this function last wrote there: for small parts that
 * are redrawn on every update (readouts, toggle icons) and owned by one writer.
 * @param {Element} el
 * @param {Raw} markup
 */
export const patchHtml = (el, markup) => {
  if (WRITTEN.get(el) === markup.s) return;
  setHtml(el, markup);
  WRITTEN.set(el, markup.s);
};
/** @type {WeakMap<Element, string>} */
const WRITTEN = new WeakMap();

/**
 * The one place markup is written into the DOM.
 * @param {Element | ShadowRoot} el
 * @param {Raw} markup
 */
export const setHtml = (el, markup) => {
  if (!(markup instanceof Raw)) throw new TypeError("setHtml takes markup built with html``");
  el.innerHTML = markup.s; // eslint-disable-line no-unsanitized/property -- Raw comes only from html`` (escaped) or icons
};
