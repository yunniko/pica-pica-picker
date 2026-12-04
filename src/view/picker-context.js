// The context the element hands its views and the Mixer: everything they may read or call, so they never
// reach into the element's fields. This is the element's own method, kept in its own module: it runs with
// the element as `this` (D009).
import { sortOptions, filterOptions, modelOptions, greyChroma } from "../core/options.js";
import { CONTEXT } from "./context.js";
import { lockOf, modeOf, modelOf, activePaletteOf } from "./layout.js";
import { sortOf, similarOf } from "./current-values.js";

/**
 * @this {import("../pica-pica-picker.js").PicaPicaPicker}
 * @returns {import("./context.js").PickerContext}
 */
export function createContext() {
  const el = this,
    root = /** @type {ShadowRoot} */ (this.shadowRoot);
  return {
    el,
    root,
    s: this._s,
    built: null,
    grid: null,
    mixer: null,
    mixerState: { corners: null },
    hexError: null,
    ver: 0,
    get: (name) => this._opts.get(name),
    setOption: (name, v) => this._opts.fromProperty(name, v),
    touch: (setting) => this._touched.add(setting),
    t: (key) => this._t(key),
    palettes: () => this._allPalettes(),
    activePalette: () => activePaletteOf(el[CONTEXT]),
    lock: () => lockOf(el[CONTEXT]),
    mode: () => modeOf(el[CONTEXT]),
    models: () => modelOptions(this._opts.get("modelOptions")),
    model: () => modelOf(el[CONTEXT]),
    sorts: () => sortOptions(this._opts.get("sortOptions")),
    filters: () => filterOptions(this._opts.get("filterOptions")),
    grey: () => greyChroma(this._opts.get("greyChroma")),
    swatchById: (id, paletteId) => this._swatchById(id, paletteId),
    idFor: (hex) => this._idFor(hex),
    select: (hex, opts, drag = false) => this._select(hex, opts, drag),
    endDrag: () => this._endDrag(),
    toggleUse: (sw) => this._toggleUse(sw),
    isInUse: (sw) => this._inUse.has(sw),
    isChosen: (sw) => this._chosen.has(sw),
    update: () => this._update(),
    render: () => this._render(),
    emit: (type, detail) => this._emit(type, detail),
    emitSort: () => this._emit("sortchange", { sort: sortOf(this._s), key: this._s.sortKey, dir: this._s.sortDir }),
    emitSimilar: () => this._emit("similarchange", { similar: similarOf(this._s), tolerance: this._s.tol }),
    frame: (key, fn) => this._frames.frame(key, fn),
    later: (key, ms, fn) => this._frames.later(key, ms, fn),
    flush: () => this._frames.flush(),
    q: (sel) => root.querySelector(sel),
    focused: (el) => !!el && root.activeElement === el,
  };
}
