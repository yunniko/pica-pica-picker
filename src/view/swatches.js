// The swatch view: what the grid shows (search, "similar", sort), the sort and filter buttons, the
// count, and the info row. The grid itself is grid.js.
import { html, ico, setHtml } from "./html.js";
import { fmt } from "../core/strings.js";
import { matchSwatches, sortSwatches, byCodeTier } from "../core/swatch-query.js";
import { setItems, rovingTo, selectedItem } from "./grid.js";

/** @typedef {import("./context.js").PickerContext} PickerContext */
/** @typedef {import("../core/palette-model.js").NormSwatch} NormSwatch */
/** @typedef {import("../core/palette-model.js").NormPalette} NormPalette */
/** @typedef {{ key: string, list: NormSwatch[], items: NormSwatch[], dim: Set<NormSwatch>, visible: number, m: ReturnType<typeof matchSwatches> }} Shown */

/** Sorted swatches per context, reused while palette and sort are unchanged. @type {WeakMap<PickerContext, { pal: NormPalette, key: string, list: NormSwatch[] }>} */
const SORTED = new WeakMap();
/** The last grid contents per context, reused while nothing that decides them changed. @type {WeakMap<PickerContext, Shown>} */
const SHOWN = new WeakMap();
/** Last state written into each sort button. @type {WeakMap<Element, string>} */
const BUTTON = new WeakMap();

/**
 * @param {PickerContext} ctx
 * @param {NormPalette} pal
 */
function sorted(ctx, pal) {
  const s = ctx.s,
    grey = ctx.grey(),
    key = s.sortKey + "|" + s.sortDir + "|" + grey;
  const hit = SORTED.get(ctx);
  if (hit && hit.pal === pal && hit.key === key) return hit.list;
  const custom = ctx.sorts().find((x) => x.id === s.sortKey && !x.builtin);
  const list = sortSwatches(pal.swatches, s.sortKey, s.sortDir, grey, custom);
  SORTED.set(ctx, { pal, key, list });
  return list;
}

/**
 * The grid's contents: sorted, searched, then filtered or faded.
 * @param {PickerContext} ctx
 * @param {NormPalette} pal
 * @returns {Shown}
 */
function shown(ctx, pal) {
  const s = ctx.s,
    fo = ctx.filters(),
    fade = ctx.get("similarMode") === "fade";
  const q = {
    sel: s.sel,
    query: ctx.get("showSearch") ? s.query : "",
    fH: s.fH && fo.includes("hue"),
    fS: s.fS && fo.includes("sat"),
    fL: s.fL && fo.includes("light"),
    tol: s.tol,
    grey: ctx.grey(),
    bands: ctx.get("similarBands"),
    units: /** @type {"oklab" | "okhsl"} */ (ctx.get("similarUnits") === "okhsl" ? "okhsl" : "oklab"),
    test: ctx.get("similarTest"),
  };
  const list = sorted(ctx, pal);
  const filtering = q.fH || q.fS || q.fL;
  const key = [q.query, q.fH, q.fS, q.fL, q.tol, q.grey, q.units, fade, filtering ? s.sel : ""].join("|");
  const last = SHOWN.get(ctx);
  // a custom test or a bands object may change behind the same key: only plain inputs are memoised
  if (last && last.list === list && last.key === key && !q.test && !q.bands) return last;
  const m = matchSwatches(pal.swatches, q);
  const hits = m.hits;
  let items = hits ? list.filter((c) => hits.has(c)) : list;
  if (!fade && filtering) items = items.filter((c) => m.set.has(c));
  if (m.q) items = byCodeTier(items, m.q);
  /** @type {Set<NormSwatch>} */
  const dim = new Set();
  if (fade && filtering) for (const c of items) if (!m.set.has(c)) dim.add(c);
  const out = { key, list, items, dim, visible: items.length - dim.size, m };
  SHOWN.set(ctx, out);
  return out;
}

/**
 * Bring the swatch view up to date: buttons, tolerance, grid contents and marks, count, info row.
 * @param {PickerContext} ctx
 */
export function updateSwatches(ctx) {
  const s = ctx.s,
    root = ctx.root;
  root.querySelectorAll('[data-act="sort"]').forEach((b) => {
    if (!(b instanceof HTMLElement)) return;
    const on = b.dataset.key === s.sortKey,
      st = on + "|" + s.sortDir;
    if (BUTTON.get(b) === st) return;
    BUTTON.set(b, st);
    b.setAttribute("aria-pressed", String(on));
    const face = b.dataset.icon ? ico(b.dataset.icon) : b.dataset.label;
    setHtml(b, html`${face}${on ? ico(s.sortDir > 0 ? "up" : "down", "s") : ""}`);
  });
  /** @type {Record<string, boolean>} */
  const pressed = { hue: s.fH, sat: s.fS, light: s.fL };
  root.querySelectorAll('[data-act="sim"]').forEach((b) => {
    if (b instanceof HTMLElement) b.setAttribute("aria-pressed", String(!!pressed[b.dataset.key || ""]));
  });
  const pal = ctx.activePalette();
  const v = shown(ctx, pal),
    m = v.m;
  const tol = ctx.q(".tol");
  if (tol) {
    tol.disabled = !m.anyFilter;
    tol.classList.toggle("dimc", !m.anyFilter);
    tol.value = s.tol;
    tol.setAttribute("aria-valuetext", "±" + s.tol + "%");
    const tv = ctx.q(".tolv");
    tv.textContent = "±" + s.tol + "%";
    tv.classList.toggle("dimc", !m.anyFilter);
  }
  const q = ctx.q(".q");
  if (q && !ctx.focused(q)) q.value = s.query;
  const clear = ctx.q(".clear");
  if (clear) clear.classList.toggle("invisible", !m.active);

  const G = ctx.grid;
  if (!G) return;
  // the tab stop: the cell the person moved to while focus is in the grid, else the selection, else the first
  const keep = !!G.roving && G.el.contains(ctx.root.activeElement) && G.index.has(G.roving) && v.items.includes(G.roving);
  setItems(ctx, v.items, v.dim);
  if (!keep) rovingTo(ctx, selectedItem(ctx) || v.items[0]);
  G.empty.hidden = v.visible > 0 || v.items.length > 0;
  const count = ctx.q(".count");
  if (count) {
    const text = fmt(ctx.t("count"), v.visible, pal.swatches.length);
    if (count.textContent !== text) {
      count.textContent = text;
      // the spoken count is a sentence, and only once typing pauses
      const live = ctx.q(".live");
      ctx.later("count", 700, () => (live.textContent = fmt(ctx.t("countLive"), v.visible, pal.swatches.length)));
    }
  }
  updateInfo(ctx);
}

/**
 * The info row: the hovered or selected swatch, and the in-use toggle.
 * @param {PickerContext} ctx
 */
export function updateInfo(ctx) {
  if (!ctx.built || ctx.built.mode !== "sw") return;
  const s = ctx.s;
  const sw = s.hover || (s.selId != null ? ctx.swatchById(s.selId, s.selPal) : null);
  const hex = sw ? sw.hex : s.sel;
  ctx.q(".isw").style.background = hex;
  const nm = ctx.q(".iname");
  nm.textContent = sw ? (sw.code ? sw.code + " · " + sw.name : sw.name) : ctx.el.colorName(hex) || ctx.t("customColor");
  const b = ctx.q(".iuse");
  if (!b) return;
  const on = !!sw && ctx.isInUse(sw.id);
  b.classList.toggle("invisible", !sw);
  b.setAttribute("aria-pressed", String(on));
  b.setAttribute("aria-label", ctx.t(on ? "unmarkInUse" : "markInUse"));
  b.title = ctx.t(on ? "unmarkInUse" : "markInUse");
}
