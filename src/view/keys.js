// The keyboard (D016): confirm shortcuts, Escape, the colour field's arrows, the grid, and the roving
// groups (tabs, sort, similar, model), which are one tab stop each with manual activation.
import { clamp } from "../util.js";
import { gridKey, selectedItem } from "./grid.js";
import { applyHex, pickSwatch, selectHsv } from "./controls.js";

/** @typedef {import("./context.js").PickerContext} PickerContext */

const ROVE_ITEMS = '[role="tab"], .seg';
/** @type {Record<string, number>} */
const ROVE_STEP = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/**
 * @param {PickerContext} ctx
 * @param {KeyboardEvent} e
 */
export function onKey(ctx, e) {
  const t = /** @type {HTMLElement} */ (e.target);
  const confirm = !!ctx.get("confirm");
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
    if (!confirm) return;
    e.preventDefault();
    if (t.classList.contains("hex") && !applyHex(ctx, /** @type {HTMLInputElement} */ (t).value)) return;
    ctx.flush();
    ctx.el.commit();
    return;
  }
  if (e.key === "Escape") {
    if (t instanceof HTMLInputElement && t.type === "search" && t.value) {
      e.preventDefault(); // the one Escape the picker keeps: the host's dialog stays open
      t.value = "";
      ctx.s.query = "";
      ctx.update();
      return;
    }
    // not prevented: a host dialog closes on the same key
    if (confirm) ctx.el.cancel();
    return;
  }
  if (t.classList.contains("hex") && e.key === "Enter") {
    e.preventDefault();
    if (applyHex(ctx, /** @type {HTMLInputElement} */ (t).value) && confirm) ctx.el.commit();
    return;
  }
  if (t.classList.contains("sv")) return svKey(ctx, e);
  if (t.classList.contains("cell"))
    return void gridKey(ctx, e, (sw) => {
      // Enter on the swatch already selected confirms it
      if (confirm && e.key === "Enter" && sw === selectedItem(ctx)) ctx.el.commit();
      else pickSwatch(ctx, sw);
    });
  const group = t.closest("[data-rove]");
  if (group) roveKey(group, t, e);
}

/**
 * Arrows, Home and End move focus inside a roving group; Enter and Space activate (the button's own click).
 * @param {Element} group
 * @param {HTMLElement} t
 * @param {KeyboardEvent} e
 */
function roveKey(group, t, e) {
  const items = /** @type {HTMLElement[]} */ ([...group.querySelectorAll(ROVE_ITEMS)]);
  const i = items.indexOf(t);
  if (i < 0) return;
  const n = items.length;
  const to = e.key === "Home" ? 0 : e.key === "End" ? n - 1 : e.key in ROVE_STEP ? (i + ROVE_STEP[e.key] + n) % n : -1;
  if (to < 0) return;
  e.preventDefault();
  t.tabIndex = -1;
  items[to].tabIndex = 0;
  items[to].focus();
  if (group.querySelector(".strip")) items[to].scrollIntoView({ block: "nearest", inline: "nearest" });
}

/**
 * Write the active tab and model, and give each roving group one tab stop: the focused item while focus
 * is in the group, else the active one, else the first.
 * @param {PickerContext} ctx
 */
export function syncRove(ctx) {
  const mode = ctx.built && ctx.built.mode,
    pal = ctx.activePalette().id,
    model = ctx.model();
  ctx.root.querySelectorAll('[role="tab"]').forEach((b) => {
    if (!(b instanceof HTMLElement)) return;
    const on =
      b.dataset.act === "tab-all"
        ? mode === "all"
        : b.dataset.act === "tab-mixer"
          ? mode === "mixer"
          : mode === "sw" && b.dataset.id === pal;
    b.setAttribute("aria-selected", String(on));
  });
  ctx.root.querySelectorAll('[data-act="model"]').forEach((b) => {
    if (b instanceof HTMLElement) b.setAttribute("aria-pressed", String(b.dataset.model === model));
  });
  const active = ctx.root.activeElement;
  ctx.root.querySelectorAll("[data-rove]").forEach((g) => {
    const items = /** @type {HTMLElement[]} */ ([...g.querySelectorAll(ROVE_ITEMS)]);
    const stop =
      items.find((b) => b === active) ||
      items.find((b) => b.getAttribute("aria-selected") === "true" || b.getAttribute("aria-pressed") === "true") ||
      items[0];
    for (const b of items) {
      const ti = b === stop ? 0 : -1;
      if (b.tabIndex !== ti) b.tabIndex = ti;
    }
  });
}

/**
 * @param {PickerContext} ctx
 * @param {KeyboardEvent} e
 */
function svKey(ctx, e) {
  const step = e.shiftKey ? 0.1 : 0.01,
    hsv = { ...ctx.s.hsv };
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
