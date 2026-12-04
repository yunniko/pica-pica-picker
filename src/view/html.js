// Markup is built only with the `html` tag: every interpolated value is escaped unless it is a `Raw`
// (an icon, or markup the tag already built). `setHtml` accepts nothing else, so an unescaped string
// cannot reach the DOM by accident.
import { esc } from "../util.js";
import { icon } from "../icons.js";

/** Markup that is already safe. */
export class Raw {
  /** @param {string} s */
  constructor(s) {
    this.s = s;
  }
  toString() {
    return this.s;
  }
}

/** @param {unknown} v @returns {string} */
const part = (v) => (v instanceof Raw ? v.s : Array.isArray(v) ? v.map(part).join("") : v == null || v === false ? "" : esc(v));

/**
 * Tagged template: html`<b title="${name}">${raw(icon("x"))}</b>`. Arrays are joined; null, undefined and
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
 * An icon as trusted markup.
 * @param {string} name
 * @param {string} [cls]
 */
export const ico = (name, cls = "") => new Raw(icon(name, cls));

/**
 * The one place markup is written into the DOM.
 * @param {Element | ShadowRoot} el
 * @param {Raw} markup
 */
export const setHtml = (el, markup) => {
  if (!(markup instanceof Raw)) throw new TypeError("setHtml takes markup built with html``");
  el.innerHTML = markup.s; // eslint-disable-line no-unsanitized/property -- Raw comes only from html`` (escaped) or icons
};
