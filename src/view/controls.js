// Input: pointer, keyboard and field listeners for the markup `template.js` builds, and the
// delegated click and key handlers on the shadow root.
import { normalizeHex, hsvToHex } from "../color.js";
import { clamp } from "../util.js";
import { sliderSpec } from "../core/color-models.js";
import { cellSwatch, rovingTo, gridKey, updateInfo, scrollToSelected } from "./swatches.js";

/** @typedef {import("./context.js").PickerContext} PickerContext */
/** @typedef {import("../core/palette-model.js").NormSwatch} NormSwatch */

/**
 * Attach the listeners for freshly built markup.
 * @param {PickerContext} ctx
 */
export function wire(ctx) {
  const root = ctx.root;
  const strip = ctx.q(".strip");
  if (strip)
    strip.addEventListener(
      "wheel",
      (/** @type {WheelEvent} */ e) => {
        if (strip.scrollWidth > strip.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
          strip.scrollLeft += e.deltaY;
          e.preventDefault();
        }
      },
      { passive: false }
    );

  const sv = ctx.q(".sv");
  if (sv) {
    /** @param {PointerEvent} e */
    const at = (e) => {
      const r = sv.getBoundingClientRect();
      const hsv = {
        h: ctx.s.hsv.h,
        s: clamp((e.clientX - r.left) / r.width, 0, 1),
        v: 1 - clamp((e.clientY - r.top) / r.height, 0, 1),
      };
      selectHsv(ctx, hsv);
    };
    /** @type {PointerEvent | null} */
    let last = null;
    let dragging = false;
    sv.addEventListener("pointerdown", (/** @type {PointerEvent} */ e) => {
      e.preventDefault();
      sv.focus();
      try {
        sv.setPointerCapture(e.pointerId);
      } catch (err) {
        /* ignore */
      }
      dragging = true;
      at(e);
    });
    sv.addEventListener("pointermove", (/** @type {PointerEvent} */ e) => {
      if (!dragging) return;
      last = e;
      // through the picker's frame queue, which disconnectedCallback clears
      ctx.frame("sv", () => {
        if (last && dragging) at(last);
      });
    });
    /** @param {PointerEvent} e */
    const end = (e) => {
      if (!dragging) return;
      // A release applies the last move first; a cancel drops it (the queued frame sees dragging === false).
      if (e.type === "pointerup") ctx.flush();
      dragging = false;
      ctx.endDrag();
    };
    sv.addEventListener("pointerup", end);
    sv.addEventListener("pointercancel", end);
    sv.addEventListener("lostpointercapture", end);
    sv.addEventListener("keyup", () => ctx.endDrag());

    const hue = ctx.q(".huein");
    hue.addEventListener("input", () =>
      ctx.frame("hue", () => {
        const hsv = { ...ctx.s.hsv, h: Number(hue.value) };
        selectHsv(ctx, hsv);
      })
    );
    hue.addEventListener("change", () => release(ctx));
    /** @type {NodeListOf<HTMLInputElement>} */ (root.querySelectorAll(".sr")).forEach((el) => {
      el.addEventListener("input", () => ctx.frame("sr" + el.dataset.i, () => onSlider(ctx, Number(el.dataset.i), el.value, true)));
      el.addEventListener("change", () => release(ctx));
    });
    /** @type {NodeListOf<HTMLInputElement>} */ (root.querySelectorAll(".num")).forEach((el) => {
      el.addEventListener("change", () => onSlider(ctx, Number(el.dataset.i), el.value, false));
      el.addEventListener("blur", () => ctx.update());
    });
  }
  const hex = ctx.q(".hex");
  if (hex) {
    hex.addEventListener("input", () => {
      const h = normalizeHex(hex.value);
      if (h && hex.value.replace("#", "").trim().length === 6) ctx.select(h, ctx.idFor(h));
    });
    hex.addEventListener("change", () => {
      const h = normalizeHex(hex.value);
      if (h && h !== ctx.s.sel) ctx.select(h, ctx.idFor(h));
    });
    hex.addEventListener("blur", () => ctx.update());
  }

  const q = ctx.q(".q");
  if (q)
    q.addEventListener("input", () => {
      ctx.s.query = q.value;
      ctx.update();
    });
  const tol = ctx.q(".tol");
  if (tol) {
    tol.addEventListener("input", () =>
      ctx.frame("tol", () => {
        ctx.s.tol = Number(tol.value);
        ctx.update();
      })
    );
    tol.addEventListener("change", () => {
      ctx.s.tol = Number(tol.value);
      ctx.emitSimilar();
    }); // once, on release
  }
  const grid = ctx.q(".grid");
  if (grid) {
    grid.addEventListener("mouseover", (/** @type {MouseEvent} */ e) => {
      const c = /** @type {Element} */ (e.target).closest(".cell");
      if (c && ctx.s.hover !== cellSwatch(c)) {
        ctx.s.hover = /** @type {NormSwatch | null} */ (cellSwatch(c));
        updateInfo(ctx);
      }
    });
    grid.addEventListener("mouseleave", () => {
      ctx.s.hover = null;
      updateInfo(ctx);
    });
    grid.addEventListener("contextmenu", (/** @type {MouseEvent} */ e) => {
      const c = /** @type {Element} */ (e.target).closest(".cell");
      if (c) {
        e.preventDefault();
        ctx.toggleUse(cellSwatch(c));
      }
    });
  }
}

/**
 * Select a colour picked in HSV (the field, the hue slider, the field's keys) as a drag step.
 * @param {PickerContext} ctx
 * @param {{ h: number, s: number, v: number }} hsv
 */
function selectHsv(ctx, hsv) {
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
 * Pick the swatch a cell shows.
 * @param {PickerContext} ctx
 * @param {HTMLButtonElement} cell
 */
function pickCell(ctx, cell) {
  const sw = cellSwatch(cell);
  if (!sw) return;
  rovingTo(ctx, cell);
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
export function onClick(ctx, e) {
  const b = /** @type {HTMLElement | null} */ (/** @type {Element} */ (e.target).closest("[data-act]"));
  if (!b) return;
  const s = ctx.s;
  switch (b.dataset.act) {
    case "tab-all":
      s.mode = "all";
      ctx.render();
      break;
    case "tab-mixer":
      s.mode = "mixer";
      ctx.render();
      break;
    case "tab-pal": {
      const id = b.dataset.id;
      s.mode = "sw";
      s.pal = /** @type {string} */ (id);
      s.hover = null;
      ctx.emit("palettechange", { id });
      ctx.render();
      ctx.frame("scroll", () => scrollToSelected(ctx));
      break;
    }
    case "model":
      s.model = /** @type {string} */ (b.dataset.model);
      ctx.render();
      break;
    case "sort": {
      const k = /** @type {string} */ (b.dataset.key);
      if (s.sortKey === k) s.sortDir = /** @type {1 | -1} */ (-s.sortDir);
      else {
        s.sortKey = k;
        s.sortDir = 1;
      }
      ctx.update();
      ctx.emitSort();
      break;
    }
    case "sim": {
      const k = /** @type {Record<string, "fH" | "fS" | "fL">} */ ({ hue: "fH", sat: "fS", light: "fL" })[
        /** @type {string} */ (b.dataset.key)
      ];
      s[k] = !s[k];
      ctx.update();
      ctx.emitSimilar();
      break;
    }
    case "clear": {
      const had = s.fH || s.fS || s.fL;
      s.query = "";
      s.fH = s.fS = s.fL = false;
      ctx.update();
      if (had) ctx.emitSimilar();
      break;
    }
    case "use":
      ctx.toggleUse(s.hover || ctx.swatchById(s.selId, s.selPal));
      break;
    case "cell":
      pickCell(ctx, /** @type {HTMLButtonElement} */ (b));
      break;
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

/**
 * Delegated keys: Escape clears the search or cancels; the colour field and the grid move.
 * @param {PickerContext} ctx
 * @param {KeyboardEvent} e
 */
export function onKey(ctx, e) {
  if (e.key === "Escape") {
    const t = /** @type {HTMLInputElement | null} */ (e.target);
    if (t && t.tagName === "INPUT" && t.type === "search" && t.value) {
      e.preventDefault();
      t.value = "";
      t.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }
    if (ctx.get("confirm")) {
      e.preventDefault();
      ctx.el.cancel();
      return;
    }
  }
  const t = /** @type {HTMLElement} */ (e.target);
  if (t.classList && t.classList.contains("sv")) return svKey(ctx, e);
  if (t.classList && t.classList.contains("cell")) return gridKey(ctx, e, (c) => pickCell(ctx, c));
}

/**
 * @param {PickerContext} ctx
 * @param {KeyboardEvent} e
 */
function svKey(ctx, e) {
  const step = e.shiftKey ? 0.1 : 0.01,
    s = ctx.s,
    hsv = { ...s.hsv };
  switch (e.key) {
    case "ArrowLeft":
      hsv.s = clamp(hsv.s - step, 0, 1);
      break;
    case "ArrowRight":
      hsv.s = clamp(hsv.s + step, 0, 1);
      break;
    case "ArrowUp":
      hsv.v = clamp(hsv.v + step, 0, 1);
      break;
    case "ArrowDown":
      hsv.v = clamp(hsv.v - step, 0, 1);
      break;
    case "Home":
      hsv.s = 0;
      break;
    case "End":
      hsv.s = 1;
      break;
    default:
      return;
  }
  e.preventDefault();
  selectHsv(ctx, hsv);
}
