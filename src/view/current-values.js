// The current values (D010): settings the person changes in the picker, which a host may also assign.
// Like `<input>.value`: an assignment applies at once, the person may change it later, no event fires for
// it, and a host reverts a change by assigning the old value. null hands a setting back to its default-*
// option, which then moves it whenever it changes. They are the element's own accessors, kept in their own
// module and installed on its prototype, so they run with the element as `this` (D009).
import { MODELS, startSimilar, startSort, sortOptions, toleranceOf, sortOf, similarOf } from "../core/options.js";
import { warnOnce } from "../core/diagnostics.js";
import { CONTEXT } from "./context.js";
import { activePaletteOf, modelOf } from "./layout.js";

/** @typedef {import("../pica-pica-picker.js").PicaPicaPicker} Picker */
/** @typedef {"palette" | "sort" | "similar" | "tolerance" | "model"} Setting */

/** The default-* option each setting falls back to. */
const DEFAULTS = /** @type {const} */ ({
  palette: "defaultPalette",
  sort: "defaultSort",
  similar: "defaultSimilar",
  tolerance: "defaultTolerance",
  model: "defaultModel",
});

/**
 * Put a value into a setting's state; `v` is an assigned value or its default-* option's. Returns false
 * when the value was refused, so it does not count as the host's choice.
 * @type {Record<Setting, (this: Picker, v: unknown) => boolean | void>}
 */
const APPLY = {
  palette(v) {
    this._s.pal = v == null ? null : String(v);
  },
  sort(v) {
    const { key, dir } = startSort(
      v,
      sortOptions(this._opts.get("sortOptions")).map((x) => x.id)
    );
    Object.assign(this._s, { sortKey: key, sortDir: dir });
  },
  similar(v) {
    const { fH, fS, fL } = startSimilar(v, null);
    Object.assign(this._s, { fH, fS, fL });
  },
  tolerance(v) {
    this._s.tol = toleranceOf(v, this._s.tol);
  },
  model(v) {
    if (!MODELS.includes(/** @type {string} */ (v))) return false;
    this._s.model = /** @type {string} */ (v);
  },
};

/**
 * Move a setting to its default-* option, unless the person or the host has set it. `force` moves it
 * anyway (a sort no longer on offer). Called with the element as `this`.
 * @this {Picker}
 * @param {Setting} setting
 * @param {boolean} [force]
 * @returns {boolean} whether it moved
 */
export function applyDefault(setting, force = false) {
  if (!force && this._touched.has(setting)) return false;
  APPLY[setting].call(this, this._opts.get(DEFAULTS[setting]));
  return true;
}

/**
 * The setting a default-* option moves, if it is one.
 * @param {string} option
 * @returns {Setting | undefined}
 */
export const settingOfDefault = (option) =>
  /** @type {Setting | undefined} */ (Object.keys(DEFAULTS).find((k) => DEFAULTS[/** @type {Setting} */ (k)] === option));

/**
 * The host assigned a setting: it applies now, and null hands it back to its default.
 * @this {Picker}
 * @param {Setting} setting
 * @param {unknown} v
 */
function assign(setting, v) {
  if (v != null) {
    if (APPLY[setting].call(this, v) !== false) this._touched.add(setting);
    return;
  }
  this._touched.delete(setting);
  APPLY[setting].call(this, this._opts.get(DEFAULTS[setting]));
}

/** @type {Record<Setting, { get(this: Picker): unknown, set(this: Picker, v: unknown): void }>} */
const ACCESSORS = {
  // The palette tab shown. Assigning one shows it.
  palette: {
    get() {
      return activePaletteOf(this[CONTEXT]).id || null;
    },
    set(v) {
      const s = this._s,
        was = s.pal;
      assign.call(this, "palette", v);
      if (s.pal === was && s.mode === "sw") return;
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
      assign.call(this, "sort", v);
      this._updates.schedule("update");
    },
  },
  similar: {
    get() {
      return similarOf(this._s);
    },
    set(v) {
      assign.call(this, "similar", v);
      this._updates.schedule("update");
    },
  },
  tolerance: {
    get() {
      return this._s.tol;
    },
    set(v) {
      assign.call(this, "tolerance", v);
      this._updates.schedule("update");
    },
  },
  // The colour model the sliders show.
  model: {
    get() {
      return modelOf(this[CONTEXT]);
    },
    set(v) {
      const m = v ?? this._opts.get("defaultModel");
      if (!MODELS.includes(/** @type {string} */ (m))) warnOnce("model", `model: ${JSON.stringify(m)} is not one of ${MODELS.join(", ")}`);
      assign.call(this, "model", v);
      this._updates.schedule("render");
    },
  },
};

/** The names, in the order they apply when set before the element upgrades. */
export const CURRENT_VALUES = /** @type {Setting[]} */ (Object.keys(ACCESSORS));

/** @param {object} proto */
export function defineCurrentValues(proto) {
  for (const [name, { get, set }] of Object.entries(ACCESSORS)) Object.defineProperty(proto, name, { configurable: true, get, set });
}
