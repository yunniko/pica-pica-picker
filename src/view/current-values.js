// The current values (D010): settings the person changes in the picker, which a host may also assign.
// Like `<input>.value`: an assignment applies at once, the person may change it later, no event fires for
// it, and a host reverts a change by assigning the old value. null hands a setting back to its default-*
// option. They are the element's own accessors, kept in their own module and installed on its prototype,
// so they run with the element as `this` (D009).
import { MODELS, startSimilar } from "../core/options.js";
import { warnOnce } from "../core/diagnostics.js";
import { clamp } from "../util.js";
import { CONTEXT } from "./context.js";
import { activePaletteOf, modelOf } from "./layout.js";

/** @typedef {import("../pica-pica-picker.js").PicaPicaPicker} Picker */
/** @typedef {import("../core/selection.js").ViewState} ViewState */

/**
 * A tolerance value clamped to 3–40, or `fallback` when it is not a number.
 * @param {unknown} v
 * @param {number} fallback
 */
export const toleranceOf = (v, fallback) => {
  const t = Number(v);
  return Number.isFinite(t) ? clamp(Math.round(t), 3, 40) : fallback;
};

/**
 * The sort shown, in the `defaultSort` form ("-hue" is descending).
 * @param {ViewState} s
 */
export const sortOf = (s) => (s.sortDir < 0 ? "-" : "") + s.sortKey;

/**
 * The "similar" filters on, in the `defaultSimilar` form.
 * @param {ViewState} s
 */
export const similarOf = (s) => /** @type {string[]} */ ([s.fH && "hue", s.fS && "sat", s.fL && "light"].filter(Boolean));

/**
 * Record that a setting was assigned (null hands it back to its default).
 * @this {Picker}
 * @param {string} setting
 * @param {unknown} v
 */
function touch(setting, v) {
  if (v == null) this._touched.delete(setting);
  else this._touched.add(setting);
}

/** @type {Record<string, { get(this: Picker): unknown, set(this: Picker, v: unknown): void }>} */
const ACCESSORS = {
  // The palette tab shown. Assigning one shows it; null returns to `defaultPalette`.
  palette: {
    get() {
      return activePaletteOf(this[CONTEXT]).id || null;
    },
    set(v) {
      const s = this._s;
      const id = v == null ? this._opts.get("defaultPalette") : String(v);
      touch.call(this, "pal", v);
      if (s.pal === id && s.mode === "sw") return;
      s.pal = id;
      s.mode = "sw";
      s.hover = null;
      this._updates.schedule("render");
      this._updates.schedule("scroll");
    },
  },
  sort: {
    get() {
      return sortOf(this._s);
    },
    set(v) {
      touch.call(this, "sort", v);
      Object.assign(this._s, this._sortFrom(v == null ? this._opts.get("defaultSort") : v));
      this._updates.schedule("update");
    },
  },
  similar: {
    get() {
      return similarOf(this._s);
    },
    set(v) {
      touch.call(this, "similar", v);
      const { fH, fS, fL } = startSimilar(v == null ? this._opts.get("defaultSimilar") : v, null);
      Object.assign(this._s, { fH, fS, fL });
      this._updates.schedule("update");
    },
  },
  tolerance: {
    get() {
      return this._s.tol;
    },
    set(v) {
      touch.call(this, "tol", v);
      this._s.tol = toleranceOf(v == null ? this._opts.get("defaultTolerance") : v, this._s.tol);
      this._updates.schedule("update");
    },
  },
  // The colour model the sliders show.
  model: {
    get() {
      return modelOf(this[CONTEXT]);
    },
    set(v) {
      touch.call(this, "model", v);
      const m = v == null ? this._opts.get("defaultModel") : v;
      if (MODELS.includes(/** @type {string} */ (m))) this._s.model = /** @type {string} */ (m);
      else warnOnce("model", `model: ${JSON.stringify(m)} is not one of ${MODELS.join(", ")}`);
      this._updates.schedule("render");
    },
  },
};

/** The names, in the order they apply when set before the element upgrades. */
export const CURRENT_VALUES = Object.keys(ACCESSORS);

/** @param {object} proto */
export function defineCurrentValues(proto) {
  for (const [name, { get, set }] of Object.entries(ACCESSORS)) Object.defineProperty(proto, name, { configurable: true, get, set });
}
