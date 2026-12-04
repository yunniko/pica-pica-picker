// The host's theme, touch sizing and custom accent (D010, D015). Nothing is written to the host: theme
// and touch are custom states the stylesheet keys off, and the accent is set on the internal root, so
// a host's own inline tokens are never touched.
import { normalizeHex } from "../color.js";
import { textOn } from "../core/contrast.js";
import { warnOnce } from "../core/diagnostics.js";

/**
 * Apply `accent` (any CSS colour; a hex also gets a computed on-accent text colour), or undo it.
 * @param {HTMLElement | null} root the picker's internal root (null before the first render)
 * @param {unknown} accent
 */
export function applyAccent(root, accent) {
  if (!root) return;
  const a = typeof accent === "string" && accent.trim() ? accent.trim() : null;
  const hex = a && normalizeHex(a);
  if (a && !hex && typeof CSS !== "undefined" && !CSS.supports("color", a))
    warnOnce("accent", `accent is not a colour: ${JSON.stringify(a)}`);
  const on = hex ? textOn(hex, "#0B1020", "#FFFFFF") : null;
  for (const [prop, v] of /** @type {[string, string | null][]} */ ([
    ["--ppp-accent", a],
    ["--ppp-on-accent", on],
  ]))
    if (v) root.style.setProperty(prop, v);
    else root.style.removeProperty(prop);
}

/**
 * Set the custom states the stylesheet reads: `dark` or `light` for a fixed theme, `touch` for touch sizing.
 * Browsers without CustomStateSet keep the light, compact default.
 * @param {CustomStateSet | undefined} states
 * @param {unknown} theme
 * @param {unknown} touch
 */
export function applyStates(states, theme, touch) {
  if (!states) return;
  for (const [k, on] of /** @type {[string, boolean][]} */ ([
    ["dark", theme === "dark"],
    ["light", theme === "light"],
    ["touch", !!touch],
  ]))
    try {
      if (on) states.add(k);
      else states.delete(k);
    } catch {
      /* a browser that only accepts the old "--name" form: the default theme and sizing apply */
    }
}
