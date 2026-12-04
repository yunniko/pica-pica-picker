// Which layout the picker shows: the `only` lock, the tab mode, the colour model and the active palette.
import { MODELS } from "../core/options.js";
import { registry } from "./context.js";

/** @typedef {import("./context.js").PickerContext} PickerContext */
/** @typedef {import("./context.js").Lock} Lock */
/** @typedef {import("../core/palette-model.js").NormPalette} NormPalette */

const EMPTY_PALETTE = { id: "", name: "", swatches: [], raw: {} };

/**
 * The view `only` pins the picker to, or null.
 * @param {PickerContext} ctx
 * @returns {Lock | null}
 */
export function lockOf(ctx) {
  const o = ctx.get("only");
  if (!o) return null;
  if (MODELS.includes(o)) return { mode: "all", model: o, label: ctx.t("model_" + o) };
  if (o === "all") return { mode: "all", model: null, label: null };
  // without the add-on the Mixer panel shows a placeholder rather than silently showing something else
  if (o === "mixer" || o === "triangle") return { mode: "mixer", label: registry.mixer ? registry.mixer.label || "Mixer" : null };
  const p = ctx.palettes().find((x) => x.id === o);
  return p ? { mode: "sw", pal: p, label: p.name } : null;
}

/**
 * @param {PickerContext} ctx
 * @returns {"all" | "mixer" | "sw"}
 */
export function modeOf(ctx) {
  const lk = lockOf(ctx);
  if (lk) return lk.mode;
  if (ctx.s.mode === "mixer" && !registry.mixer) return "sw";
  return ctx.s.mode;
}

/**
 * @param {PickerContext} ctx
 * @returns {string | null}
 */
export function modelOf(ctx) {
  const lk = lockOf(ctx);
  if (lk && lk.model) return lk.model;
  const mo = ctx.models();
  return mo.includes(ctx.s.model) ? ctx.s.model : mo[0] || null;
}

/**
 * @param {PickerContext} ctx
 * @returns {NormPalette}
 */
export function activePaletteOf(ctx) {
  const lk = lockOf(ctx);
  if (lk && lk.pal) return lk.pal;
  const ps = ctx.palettes();
  const id = ctx.get("palette") ?? ctx.s.pal;
  return ps.find((p) => p.id === id) || ps[0] || EMPTY_PALETTE;
}
