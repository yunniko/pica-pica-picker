// The host's custom accent (D015): `--ppp-accent` and a readable `--ppp-on-accent` set inline on the
// element. Only what this module wrote is ever removed, so a host's own inline token survives.
import { normalizeHex } from "../color.js";
import { textOn } from "../core/contrast.js";
import { warnOnce } from "../core/diagnostics.js";

/** What was last written per element, so a later change removes only that. @type {WeakMap<HTMLElement, { accent: string, on: string }>} */
const WROTE = new WeakMap();

/**
 * @param {HTMLElement} el
 * @param {string} prop
 * @param {string | null} value
 * @param {string | undefined} mine the value this module wrote before
 */
function put(el, prop, value, mine) {
  if (value) el.style.setProperty(prop, value);
  else if (mine !== undefined && el.style.getPropertyValue(prop) === mine) el.style.removeProperty(prop);
}

/**
 * Apply `accent` (any CSS colour; a hex also gets a computed on-accent text colour), or undo it.
 * @param {HTMLElement} el
 * @param {unknown} accent
 */
export function applyAccent(el, accent) {
  const was = WROTE.get(el);
  const a = typeof accent === "string" && accent.trim() ? accent.trim() : null;
  const hex = a && normalizeHex(a);
  if (a && !hex && typeof CSS !== "undefined" && !CSS.supports("color", a))
    warnOnce("accent", `accent is not a colour: ${JSON.stringify(a)}`);
  const on = hex ? textOn(hex, "#0B1020", "#FFFFFF") : null;
  put(el, "--ppp-accent", a, was && was.accent);
  put(el, "--ppp-on-accent", on, was && was.on);
  if (a) WROTE.set(el, { accent: a, on: on || "" });
  else WROTE.delete(el);
}
