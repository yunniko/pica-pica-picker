// The swatch view: the grid of cells (built once per palette, then only updated), the sort and
// filter buttons, the info row, and keyboard movement inside the grid.
import { icon } from "../icons.js";
import { esc, clamp, setHtml } from "../util.js";
import { fmt } from "../core/strings.js";
import { matchSwatches, sortSwatches, searchHit, byCodeTier } from "../core/swatch-query.js";

/** @typedef {import("./context.js").PickerContext} PickerContext */
/** @typedef {import("./context.js").GridState} GridState */
/** @typedef {import("../core/palette-model.js").NormSwatch} NormSwatch */
/** @typedef {import("../core/palette-model.js").NormPalette} NormPalette */
/** @typedef {{ order?: number, hide?: boolean, dim?: boolean, iu?: boolean, ch?: boolean, sel?: boolean, label?: string }} CellState */

/** The swatch each cell shows. @type {WeakMap<Element, NormSwatch>} */
const SWATCH = new WeakMap();
/** What was last written into each cell, so unchanged cells are not touched. @type {WeakMap<Element, CellState>} */
const STATE = new WeakMap();
/** Last markup written into each sort button. @type {WeakMap<Element, string>} */
const BUTTON_HTML = new WeakMap();
/** Sorted swatches per context, reused while palette and sort are unchanged. @type {WeakMap<PickerContext, { pal: NormPalette, key: string, list: NormSwatch[] }>} */
const SORTED = new WeakMap();

/**
 * The swatch a grid cell shows, or undefined for anything else.
 * @param {Element | null} el
 */
export const cellSwatch = (el) => (el ? SWATCH.get(el) : undefined);
/** @param {Element} el */
const cellState = (el) => /** @type {CellState} */ (STATE.get(el));

/**
 * @param {PickerContext} ctx
 * @param {NormPalette} pal
 */
function matches(ctx, pal) {
  const s = ctx.s,
    fo = ctx.filters();
  return matchSwatches(pal.swatches, {
    sel: s.sel,
    query: ctx.get("showSearch") ? s.query : "",
    fH: s.fH && fo.includes("hue"),
    fS: s.fS && fo.includes("sat"),
    fL: s.fL && fo.includes("light"),
    tol: s.tol,
    grey: ctx.grey(),
    bands: ctx.get("similarBands"),
    units: ctx.get("similarUnits") === "okhsl" ? "okhsl" : "oklab",
    test: ctx.get("similarTest"),
  });
}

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
 * Build the cells for a palette, or reuse them when grid and palette are unchanged.
 * @param {PickerContext} ctx
 * @param {NormPalette} pal
 * @returns {GridState}
 */
function ensureGrid(ctx, pal) {
  const grid = ctx.q(".grid");
  if (ctx.grid && ctx.grid.pal === pal && ctx.grid.el === grid) return ctx.grid;
  const html =
    pal.swatches
      .map((c, i) => {
        const light = c.L > 0.65,
          mark = light ? "#000" : "#fff",
          edge = light ? "rgba(255,255,255,.6)" : "rgba(0,0,0,.6)";
        return `<button class="cell" role="option" tabindex="-1" data-act="cell" data-i="${i}" aria-selected="false" title="${esc(c.code ? c.code + " · " + c.name : c.name)}" style="background:${c.hex}"><span class="use" style="background:${mark};box-shadow:0 0 0 1px ${edge}"></span><svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6L9 17l-5-5" fill="none" stroke="${edge}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"></path><path d="M20 6L9 17l-5-5" fill="none" stroke="${mark}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"></path></svg></button>`;
      })
      .join("") + `<div class="empty" hidden>${esc(ctx.t("noMatch"))}</div>`;
  setHtml(grid, html);
  /** @type {HTMLButtonElement[]} */
  const cells = [...grid.querySelectorAll(".cell")];
  const byKey = new Map();
  cells.forEach((el, i) => {
    SWATCH.set(el, pal.swatches[i]);
    STATE.set(el, {});
    byKey.set(pal.swatches[i], el);
  });
  ctx.grid = { pal, el: grid, cells, byKey, empty: grid.querySelector(".empty"), roving: null };
  return ctx.grid;
}

/**
 * Bring the swatch view up to date: buttons, tolerance, grid order and marks, count, info row.
 * @param {PickerContext} ctx
 */
export function updateSwatches(ctx) {
  const s = ctx.s,
    root = ctx.root;
  root.querySelectorAll('[data-act="sort"]').forEach((b) => {
    if (!(b instanceof HTMLElement)) return;
    const on = b.dataset.key === s.sortKey;
    b.setAttribute("aria-pressed", String(on));
    const want = (b.dataset.icon ? icon(b.dataset.icon) : esc(b.dataset.label)) + (on ? icon(s.sortDir > 0 ? "up" : "down", "s") : "");
    if (BUTTON_HTML.get(b) !== want) {
      setHtml(b, want);
      BUTTON_HTML.set(b, want);
    }
  });
  /** @type {Record<string, boolean>} */
  const pressed = { hue: s.fH, sat: s.fS, light: s.fL };
  root.querySelectorAll('[data-act="sim"]').forEach((b) => {
    if (b instanceof HTMLElement) b.setAttribute("aria-pressed", String(!!pressed[b.dataset.key || ""]));
  });
  const pal = ctx.activePalette();
  const m = matches(ctx, pal);
  const tol = ctx.q(".tol");
  if (tol) {
    tol.disabled = !m.anyFilter;
    tol.classList.toggle("dimc", !m.anyFilter);
    tol.value = s.tol;
    const tv = ctx.q(".tolv");
    tv.textContent = "±" + s.tol;
    tv.classList.toggle("dimc", !m.anyFilter);
  }
  const q = ctx.q(".q");
  if (q && !ctx.focused(q)) q.value = s.query;
  const clear = ctx.q(".clear");
  if (clear) clear.classList.toggle("invisible", !m.active);

  const G = ensureGrid(ctx, pal);
  const fade = ctx.get("similarMode") === "fade";
  let list = sorted(ctx, pal);
  if (m.q) list = byCodeTier(list, m.q);
  const um = ctx.get("inUseMode");
  let visible = 0;
  /** @type {HTMLButtonElement | null} */
  let firstVisible = null;
  list.forEach((c, rank) => {
    const el = /** @type {HTMLButtonElement} */ (G.byKey.get(c)),
      st = cellState(el);
    const match = m.set.has(c);
    // in fade mode, search still hides; only "similar" fades
    const hit = !m.q || searchHit(c, m.q);
    const hide = fade ? !hit : !match;
    const dim = fade && hit && !match;
    if (st.order !== rank) {
      el.style.order = String(rank);
      st.order = rank;
    }
    if (st.hide !== hide) {
      el.hidden = hide;
      st.hide = hide;
    }
    if (st.dim !== dim) {
      el.classList.toggle("fade", dim);
      st.dim = dim;
    }
    const iu = um !== "off" && ctx.isInUse(c.id),
      ch = ctx.isChosen(c.id);
    if (st.iu !== iu) {
      el.classList.toggle("inuse", iu);
      st.iu = iu;
    }
    if (st.ch !== ch) {
      el.classList.toggle("chosen", ch);
      st.ch = ch;
    }
    const isSel = s.selId != null ? c.id === s.selId && (s.selPal == null || c.paletteId === s.selPal) : false;
    if (st.sel !== isSel) {
      el.classList.toggle("sel", isSel);
      el.setAttribute("aria-selected", String(isSel));
      st.sel = isSel;
    }
    const label = (c.code ? c.code + " · " : "") + c.name + (iu ? ", " + ctx.t("inUse") : "") + (ch ? ", " + ctx.t("chosen") : "");
    if (st.label !== label) {
      el.setAttribute("aria-label", label);
      st.label = label;
    }
    if (!hide) {
      visible += match ? 1 : 0;
      if (!firstVisible) firstVisible = el;
    }
  });
  G.empty.hidden = visible > 0 || !!(fade && firstVisible);
  const count = ctx.q(".count");
  if (count) count.textContent = fmt(ctx.t("count"), visible, pal.swatches.length);
  // roving tabindex: selected cell if visible, else first visible
  const selEl = G.cells.find((el) => cellState(el).sel && !cellState(el).hide);
  const want = G.roving && !cellState(G.roving).hide && G.roving === ctx.root.activeElement ? G.roving : selEl || firstVisible;
  rovingTo(ctx, want);
  updateInfo(ctx);
}

/**
 * Make `el` the grid's one tabbable cell.
 * @param {PickerContext} ctx
 * @param {HTMLButtonElement | null | undefined} el
 */
export function rovingTo(ctx, el) {
  const G = ctx.grid;
  if (!G || G.roving === el) return;
  if (G.roving) G.roving.tabIndex = -1;
  G.roving = el || null;
  if (el) el.tabIndex = 0;
}

/**
 * Arrow keys, Home and End move between visible cells; Enter and Space pick.
 * @param {PickerContext} ctx
 * @param {KeyboardEvent} e
 * @param {(cell: HTMLButtonElement) => void} pick
 */
export function gridKey(ctx, e, pick) {
  const G = ctx.grid;
  if (!G) return;
  const cells = G.cells.filter((el) => !cellState(el).hide).sort((a, b) => (cellState(a).order ?? 0) - (cellState(b).order ?? 0));
  const target = /** @type {HTMLButtonElement} */ (e.target);
  const i = cells.indexOf(target);
  if (i < 0) return;
  let cols = 1;
  const top0 = cells[0].offsetTop;
  while (cols < cells.length && cells[cols].offsetTop === top0) cols++;
  let j = i;
  switch (e.key) {
    case "ArrowRight":
      j = i + 1;
      break;
    case "ArrowLeft":
      j = i - 1;
      break;
    case "ArrowDown":
      j = i + cols;
      break;
    case "ArrowUp":
      j = i - cols;
      break;
    case "Home":
      j = 0;
      break;
    case "End":
      j = cells.length - 1;
      break;
    case "Enter":
    case " ":
      e.preventDefault();
      pick(target);
      return;
    default:
      return;
  }
  e.preventDefault();
  j = clamp(j, 0, cells.length - 1);
  const next = cells[j];
  rovingTo(ctx, next);
  next.focus();
  next.scrollIntoView({ block: "nearest" });
  ctx.s.hover = SWATCH.get(next) || null;
  updateInfo(ctx);
}

/**
 * Scroll the grid so the selected cell is centred.
 * @param {PickerContext} ctx
 */
export function scrollToSelected(ctx) {
  const G = ctx.grid;
  if (!G || !ctx.el.isConnected) return;
  const el = G.cells.find((c) => cellState(c).sel && !cellState(c).hide);
  if (!el) return;
  const grid = G.el;
  grid.scrollTop = el.offsetTop - grid.clientHeight / 2 + el.offsetHeight / 2;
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
