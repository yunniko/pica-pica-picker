// Input: every listener is delegated on the shadow root and attached once, so a rebuilt region needs
// no wiring (D012). Keys live in keys.js.
import { normalizeHex, hsvToHex } from "../color.js";
import { clamp } from "../util.js";
import { sliderSpec } from "../core/color-models.js";
import { cellSwatch, rovingTo, scrollToSelected } from "./grid.js";
import { updateInfo } from "./swatches.js";
import { onKey } from "./keys.js";
import { hit } from "./html.js";

/** @typedef {import("./context.js").PickerContext} PickerContext */
/** @typedef {import("../core/palette-model.js").NormSwatch} NormSwatch */

/**
 * Attach the root's listeners. Called once per element.
 * @param {PickerContext} ctx
 */
export function listen(ctx) {
  const root = ctx.root;
  root.addEventListener("click", (e) => onClick(ctx, /** @type {MouseEvent} */ (e)));
  root.addEventListener("keydown", (e) => onKey(ctx, /** @type {KeyboardEvent} */ (e)));
  root.addEventListener("input", (e) => onInput(ctx, e));
  root.addEventListener("change", (e) => onChange(ctx, e));
  root.addEventListener("focusout", (e) => {
    if (hit(e, ".num, .hex")) ctx.update();
  });
  root.addEventListener("keyup", (e) => {
    if (hit(e, ".sv")) ctx.endDrag();
  });

  // the colour field: one drag at a time per picker
  /** @type {HTMLElement | null} */
  let sv = null;
  /** @type {PointerEvent | null} */
  let last = null;
  /** @param {PointerEvent} e */
  const at = (e) => {
    if (!sv) return;
    const r = sv.getBoundingClientRect();
    selectHsv(ctx, { h: ctx.s.hsv.h, s: clamp((e.clientX - r.left) / r.width, 0, 1), v: 1 - clamp((e.clientY - r.top) / r.height, 0, 1) });
  };
  root.addEventListener("pointerdown", (ev) => {
    const e = /** @type {PointerEvent} */ (ev),
      el = hit(e, ".sv");
    if (!el) return;
    e.preventDefault();
    el.focus();
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* the pointer is already gone */
    }
    sv = el;
    at(e);
  });
  root.addEventListener("pointermove", (ev) => {
    if (!sv) return;
    last = /** @type {PointerEvent} */ (ev);
    // through the picker's frame queue, which disconnectedCallback clears
    ctx.frame("sv", () => last && sv && at(last));
  });
  /** @param {Event} e */
  const end = (e) => {
    if (!sv) return;
    // a release applies the last move first; a cancel drops it (the queued frame sees sv === null)
    if (e.type === "pointerup") ctx.flush();
    sv = null;
    ctx.endDrag();
  };
  for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) root.addEventListener(t, end);

  // the grid: hover shows a swatch's name; the context menu marks it in use
  root.addEventListener("mouseover", (e) => {
    const sw = cellSwatch(hit(e, ".cell"));
    if (sw && ctx.s.hover !== sw) {
      ctx.s.hover = sw;
      updateInfo(ctx);
    }
  });
  root.addEventListener("mouseout", (ev) => {
    const e = /** @type {MouseEvent} */ (ev),
      g = hit(e, ".grid");
    if (g && !(e.relatedTarget instanceof Node && g.contains(e.relatedTarget)) && ctx.s.hover) {
      ctx.s.hover = null;
      updateInfo(ctx);
    }
  });
  root.addEventListener("contextmenu", (e) => {
    const sw = cellSwatch(hit(e, ".cell"));
    if (sw) {
      e.preventDefault();
      ctx.toggleUse(sw);
    }
  });
}

/**
 * Typing and dragging: applied once per frame where a drag sends one per move.
 * @param {PickerContext} ctx
 * @param {Event} e
 */
function onInput(ctx, e) {
  const t = /** @type {HTMLInputElement} */ (e.target);
  const c = t.classList;
  // The value is read now, not when the frame runs: a redraw in between (names arriving, a host
  // assignment) writes the state back into the control and would undo what the person did.
  const v = t.value;
  if (c.contains("huein")) ctx.frame("hue", () => selectHsv(ctx, { ...ctx.s.hsv, h: Number(v) }));
  else if (c.contains("sr")) ctx.frame("sr" + t.dataset.i, () => onSlider(ctx, Number(t.dataset.i), v, true));
  else if (c.contains("hex")) {
    // a full six digits applies while typing; three digits wait for Enter or leaving the field
    const h = normalizeHex(t.value);
    if (h && t.value.replace("#", "").trim().length === 6) applyHex(ctx, t.value);
  } else if (c.contains("q")) {
    ctx.s.query = t.value;
    ctx.update();
  } else if (c.contains("tol"))
    ctx.frame("tol", () => {
      ctx.s.tol = Number(v);
      ctx.touch("tolerance");
      ctx.update();
    });
}

/**
 * Releases and committed field edits.
 * @param {PickerContext} ctx
 * @param {Event} e
 */
function onChange(ctx, e) {
  const t = /** @type {HTMLInputElement} */ (e.target);
  const c = t.classList;
  if (c.contains("huein") || c.contains("sr")) release(ctx);
  else if (c.contains("num")) onSlider(ctx, Number(t.dataset.i), t.value, false);
  else if (c.contains("hex")) applyHex(ctx, t.value);
  else if (c.contains("tol")) {
    ctx.s.tol = Number(t.value);
    ctx.touch("tolerance");
    ctx.emitSimilar(); // once, on release
  }
}

/**
 * Apply what is in the hex field. A value that is not a colour stays in the field, flagged, and selects
 * nothing. Returns whether it was a colour.
 * @param {PickerContext} ctx
 * @param {string} text
 */
export function applyHex(ctx, text) {
  const h = normalizeHex(text);
  if (!h) {
    if (text.trim() === "") return false;
    ctx.hexError = { sel: ctx.s.sel, text };
    ctx.update();
    return false;
  }
  const had = !!ctx.hexError;
  ctx.hexError = null;
  if (h !== ctx.s.sel) ctx.select(h, ctx.idFor(h));
  else if (had) ctx.update();
  return true;
}

/**
 * Select a colour picked in HSV (the field, the hue slider, the field's keys) as a drag step.
 * @param {PickerContext} ctx
 * @param {{ h: number, s: number, v: number }} hsv
 */
export function selectHsv(ctx, hsv) {
  ctx.select(hsvToHex(hsv), { hsv }, true);
}

/**
 * A slider let go: apply its last queued value, then end the drag.
 * @param {PickerContext} ctx
 */
function release(ctx) {
  ctx.flush();
  ctx.endDrag();
}

/**
 * Pick a swatch from the grid.
 * @param {PickerContext} ctx
 * @param {NormSwatch} sw
 */
export function pickSwatch(ctx, sw) {
  rovingTo(ctx, sw);
  ctx.select(sw.hex, { id: sw.id, paletteId: sw.paletteId });
}

/**
 * A slider or number field changed channel `i` of the current model.
 * @param {PickerContext} ctx
 * @param {number} i
 * @param {string} raw
 * @param {boolean} drag
 */
function onSlider(ctx, i, raw, drag) {
  if (raw === "" || isNaN(Number(raw))) return;
  const sp = sliderSpec(ctx.model(), ctx.s);
  if (!sp) return;
  const [lo, hi] = sp.ranges[i];
  const v = sp.vals.slice();
  v[i] = clamp(Math.round(Number(raw)), lo, hi);
  const r = sp.resolve(v);
  ctx.select(r.hex, r.anchored ? r.opts : { ...ctx.idFor(r.hex), ...r.opts }, drag);
}

/**
 * Delegated clicks on anything with `data-act`.
 * @param {PickerContext} ctx
 * @param {MouseEvent} e
 */
function onClick(ctx, e) {
  const b = hit(e, "[data-act]");
  if (!b) return;
  const s = ctx.s;
  switch (b.dataset.act) {
    case "tab-all":
    case "tab-mixer":
      s.mode = b.dataset.act === "tab-all" ? "all" : "mixer";
      ctx.render();
      break;
    case "tab-pal": {
      const id = /** @type {string} */ (b.dataset.id);
      s.mode = "sw";
      s.pal = id;
      s.hover = null;
      ctx.touch("palette");
      ctx.emit("palettechange", { id });
      ctx.render();
      scrollToSelected(ctx);
      break;
    }
    case "model":
      s.model = /** @type {string} */ (b.dataset.model);
      ctx.touch("model");
      ctx.render();
      break;
    case "sort": {
      const k = /** @type {string} */ (b.dataset.key);
      if (s.sortKey === k) s.sortDir = /** @type {1 | -1} */ (-s.sortDir);
      else {
        s.sortKey = k;
        s.sortDir = 1;
      }
      ctx.touch("sort");
      ctx.update();
      ctx.emitSort();
      break;
    }
    case "sim": {
      const k = /** @type {Record<string, "fH" | "fS" | "fL">} */ ({ hue: "fH", sat: "fS", light: "fL" })[
        /** @type {string} */ (b.dataset.key)
      ];
      s[k] = !s[k];
      ctx.touch("similar");
      ctx.update();
      ctx.emitSimilar();
      break;
    }
    case "clear": {
      const had = s.fH || s.fS || s.fL;
      s.query = "";
      s.fH = s.fS = s.fL = false;
      ctx.touch("similar");
      ctx.update();
      if (had) ctx.emitSimilar();
      break;
    }
    case "use":
      ctx.toggleUse(s.hover || ctx.swatchById(s.selId, s.selPal));
      break;
    case "cell": {
      const sw = cellSwatch(b);
      if (sw) pickSwatch(ctx, sw);
      break;
    }
    case "eyedropper":
      ctx.emit("eyedropper", {});
      break;
    case "cancel":
      ctx.el.cancel();
      break;
    case "ok":
      ctx.el.commit();
      break;
  }
}
