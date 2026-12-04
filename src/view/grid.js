// The swatch grid, windowed (D012): only the rows in view, plus overscan, have a cell. A cell is one
// childless button, absolutely placed, in DOM order equal to visual order; its marks are pseudo-elements.
// Cells are pooled and keep their swatch while it stays in the window. The focused and the tabbable
// cell are always rendered, so focus and the tab stop never vanish under a scroll.
import { clamp } from "../util.js";

/** @typedef {import("./context.js").PickerContext} PickerContext */
/** @typedef {import("../core/palette-model.js").NormSwatch} NormSwatch */
/**
 * @typedef {object} CellState what was last written into a cell, so unchanged cells are not touched
 * @property {NormSwatch | null} sw
 * @property {string} [pos] @property {string} [bg] @property {string} [label] @property {string} [cls]
 * @property {number} [tab] @property {number} [at] @property {number} [size]
 */
/**
 * @typedef {object} GridState
 * @property {HTMLElement} el the scroll container (role listbox)
 * @property {HTMLElement} win the positioned layer holding the cells
 * @property {HTMLElement} probe sized by `--cell`, measured for the cell size
 * @property {HTMLElement} empty
 * @property {NormSwatch[]} items what the grid shows, in visual order
 * @property {Map<NormSwatch, number>} index
 * @property {Set<NormSwatch>} dim faded items (similar-mode="fade")
 * @property {Map<NormSwatch, HTMLButtonElement>} nodes rendered cells
 * @property {HTMLButtonElement[]} free pooled cells not in the DOM
 * @property {NormSwatch | null} roving the swatch whose cell is the tab stop
 * @property {number} w @property {number} cols @property {number} rowH @property {number} cell @property {number} cw
 * @property {ResizeObserver | null} ro
 * @property {string} span the window last drawn, so a scroll inside it draws nothing
 */

const GAP = 2,
  PAD = 2,
  OVERSCAN = 8; // rows above and below the viewport; small palettes render whole

/** @type {WeakMap<Element, CellState>} */
const STATE = new WeakMap();

/**
 * The swatch a grid cell shows, or undefined for anything else.
 * @param {Element | null | undefined} el
 */
export const cellSwatch = (el) => (el && STATE.get(el)?.sw) || undefined;

/**
 * Take over a freshly built grid element.
 * @param {PickerContext} ctx
 * @param {HTMLElement} el
 */
export function attachGrid(ctx, el) {
  detachGrid(ctx);
  /** @type {GridState} */
  const G = {
    el,
    win: /** @type {HTMLElement} */ (el.querySelector(".win")),
    probe: /** @type {HTMLElement} */ (el.querySelector(".probe")),
    empty: /** @type {HTMLElement} */ (el.querySelector(".empty")),
    items: [],
    index: new Map(),
    dim: new Set(),
    nodes: new Map(),
    free: [],
    roving: null,
    w: -1,
    cols: 1,
    rowH: 0,
    cell: 0,
    cw: 0,
    ro: null,
    span: "",
  };
  ctx.grid = G;
  el.addEventListener("scroll", () => ctx.frame("grid", () => drawGrid(ctx, true)), { passive: true });
  if (ctx.el.isConnected) observeGrid(ctx);
}

/** @param {PickerContext} ctx */
function detachGrid(ctx) {
  unobserveGrid(ctx);
  ctx.grid = null;
}

/**
 * Watch the grid's size while the picker is connected (columns follow the width). Idempotent.
 * @param {PickerContext} ctx
 */
export function observeGrid(ctx) {
  const G = ctx.grid;
  if (!G || G.ro || typeof ResizeObserver === "undefined") return;
  let first = true; // the first callback reports the size drawGrid has already measured
  G.ro = new ResizeObserver(() => {
    if (first) return void (first = false);
    G.cell = 0;
    drawGrid(ctx);
  });
  G.ro.observe(G.el);
}

/** @param {PickerContext} ctx */
export function unobserveGrid(ctx) {
  const G = ctx.grid;
  if (G?.ro) G.ro.disconnect();
  if (G) G.ro = null;
}

/**
 * Give the grid what it shows, and draw once. The tab stop stays on the cell the person moved to while
 * focus is in the grid; otherwise it goes to the selection, else the first item.
 * @param {PickerContext} ctx
 * @param {NormSwatch[]} items
 * @param {Set<NormSwatch>} dim
 */
export function setItems(ctx, items, dim) {
  const G = ctx.grid;
  if (!G) return;
  if (G.items !== items) {
    G.items = items;
    G.index = new Map();
    for (let i = 0; i < items.length; i++) G.index.set(items[i], i);
  }
  G.dim = dim;
  const keep = !!G.roving && G.index.has(G.roving) && G.el.contains(ctx.root.activeElement);
  if (!keep) G.roving = selectedItem(ctx) || items[0] || null;
  drawGrid(ctx);
}

/** @param {GridState} G */
function measure(G) {
  const w = G.el.clientWidth - PAD * 2;
  const cell = G.probe.offsetHeight || 20;
  if (cell === G.cell && w === G.w) return;
  G.cell = cell;
  G.w = w;
  G.rowH = cell + GAP;
  G.cols = w > 0 ? Math.max(1, Math.floor((w + GAP) / (cell + GAP))) : 1;
  G.cw = w > 0 ? (w - GAP * (G.cols - 1)) / G.cols : cell;
  G.win.style.setProperty("--cw", G.cw + "px");
}

/**
 * The swatch the selection points at, if it is in the grid.
 * @param {PickerContext} ctx
 * @returns {NormSwatch | null}
 */
export function selectedItem(ctx) {
  const G = ctx.grid,
    s = ctx.s;
  if (!G || s.selId == null) return null;
  for (const sw of G.items) if (sw.id === s.selId && (s.selPal == null || sw.paletteId === s.selPal)) return sw;
  return null;
}

/**
 * Render the rows in view. Unchanged cells are not written; a scroll that stays inside the drawn window
 * draws nothing.
 * @param {PickerContext} ctx
 * @param {boolean} [scrolled] only the scroll position changed
 */
function drawGrid(ctx, scrolled = false) {
  const G = ctx.grid;
  if (!G || !G.el.isConnected) return;
  measure(G);
  const n = G.items.length,
    rows = Math.ceil(n / G.cols);
  G.win.style.height = Math.max(0, rows * G.rowH - GAP) + "px";
  const top = G.el.scrollTop,
    H = G.el.clientHeight;
  const r0 = Math.max(0, Math.floor(top / G.rowH) - OVERSCAN),
    r1 = Math.min(rows, Math.ceil((top + H) / G.rowH) + OVERSCAN + 1);
  const span = r0 + ":" + r1 + ":" + G.cols;
  if (scrolled && span === G.span) return;
  G.span = span;
  // the tab stop and the focused cell stay rendered outside the window, in index order
  const lo = r0 * G.cols,
    hi = Math.min(n, r1 * G.cols);
  /** @type {number[]} */
  const idx = [];
  for (const sw of [G.roving, cellSwatch(ctx.root.activeElement)]) {
    const i = sw ? G.index.get(sw) : undefined;
    if (i !== undefined && (i < lo || i >= hi) && !idx.includes(i)) idx.push(i);
  }
  idx.sort((a, b) => a - b);
  /** @type {NormSwatch[]} */
  const want = idx.filter((i) => i < lo).map((i) => G.items[i]);
  for (let i = lo; i < hi; i++) want.push(G.items[i]);
  for (const i of idx) if (i >= hi) want.push(G.items[i]);
  const wanted = new Set(want);

  // Free the cells whose swatch left the window, then give the newcomers a cell.
  for (const [sw, node] of G.nodes)
    if (!wanted.has(sw)) {
      G.nodes.delete(sw);
      node.remove();
      G.free.push(node);
    }
  /** @type {ChildNode | null} */
  let at = G.win.firstChild;
  const um = ctx.get("inUseMode"),
    sel = selectedItem(ctx);
  for (const sw of want) {
    let node = G.nodes.get(sw);
    if (!node) {
      node = G.free.pop() || newCell();
      G.nodes.set(sw, node);
    }
    if (node !== at) G.win.insertBefore(node, at);
    else at = at.nextSibling;
    paint(ctx, G, node, sw, um, sw === sel);
  }
}

function newCell() {
  const b = document.createElement("button");
  b.className = "cell";
  b.setAttribute("role", "option");
  b.dataset.act = "cell";
  STATE.set(b, { sw: null });
  return b;
}

/**
 * Write what changed into one cell.
 * @param {PickerContext} ctx
 * @param {GridState} G
 * @param {HTMLButtonElement} node
 * @param {NormSwatch} sw
 * @param {string} um in-use mode
 * @param {boolean} isSel
 */
function paint(ctx, G, node, sw, um, isSel) {
  const st = /** @type {CellState} */ (STATE.get(node));
  const i = /** @type {number} */ (G.index.get(sw));
  st.sw = sw;
  const pos = `translate(${(i % G.cols) * (G.cw + GAP)}px,${Math.floor(i / G.cols) * G.rowH}px)`;
  if (st.pos !== pos) node.style.transform = st.pos = pos;
  if (st.bg !== sw.hex) node.style.background = st.bg = sw.hex;
  const iu = um !== "off" && ctx.isInUse(sw.id),
    ch = ctx.isChosen(sw.id);
  const cls =
    "cell" +
    (sw.L > 0.65 ? " lt" : "") +
    (G.dim.has(sw) ? " fade" : "") +
    (iu ? " inuse" : "") +
    (ch ? " chosen" : "") +
    (isSel ? " sel" : "");
  if (st.cls !== cls) {
    node.className = st.cls = cls;
    node.setAttribute("aria-selected", String(isSel));
  }
  const name = sw.code ? sw.code + " · " + sw.name : sw.name;
  const label = name + (iu ? ", " + ctx.t("inUse") : "") + (ch ? ", " + ctx.t("chosen") : "");
  if (st.label !== label) {
    st.label = label;
    node.setAttribute("aria-label", label);
    node.title = name;
  }
  if (st.at !== i + 1) node.setAttribute("aria-posinset", String((st.at = i + 1)));
  if (st.size !== G.items.length) node.setAttribute("aria-setsize", String((st.size = G.items.length)));
  const tab = sw === G.roving ? 0 : -1;
  if (st.tab !== tab) node.tabIndex = st.tab = tab;
}

/**
 * The rendered cell for a swatch, scrolling it into view and drawing first when needed.
 * @param {PickerContext} ctx
 * @param {NormSwatch} sw
 * @param {"nearest" | "center"} how
 */
function reveal(ctx, sw, how) {
  const G = ctx.grid;
  if (!G || !G.index.has(sw)) return null;
  measure(G);
  const y = Math.floor(/** @type {number} */ (G.index.get(sw)) / G.cols) * G.rowH + PAD,
    H = G.el.clientHeight,
    top = G.el.scrollTop;
  if (how === "center") G.el.scrollTop = y - H / 2 + G.cell / 2;
  else if (y < top) G.el.scrollTop = y - PAD;
  else if (y + G.cell > top + H) G.el.scrollTop = y + G.cell + PAD - H;
  drawGrid(ctx);
  return G.nodes.get(sw) || null;
}

/**
 * Make a swatch's cell the grid's tab stop.
 * @param {PickerContext} ctx
 * @param {NormSwatch | null | undefined} sw
 */
export function rovingTo(ctx, sw) {
  const G = ctx.grid;
  if (!G || G.roving === sw) return;
  G.roving = sw || null;
  drawGrid(ctx);
}

/**
 * Arrow keys, Home, End, PageUp and PageDown move between cells by index; Enter and Space pick.
 * @param {PickerContext} ctx
 * @param {KeyboardEvent} e
 * @param {(sw: NormSwatch) => void} pick
 * @returns {NormSwatch | undefined} the swatch moved to
 */
export function gridKey(ctx, e, pick) {
  const G = ctx.grid;
  const sw = cellSwatch(/** @type {Element} */ (e.target));
  if (!G || !sw) return;
  const i = /** @type {number} */ (G.index.get(sw)),
    page = G.cols * Math.max(1, Math.floor(G.el.clientHeight / (G.rowH || 1)));
  /** @type {Record<string, number>} */
  const moves = {
    ArrowRight: i + 1,
    ArrowLeft: i - 1,
    ArrowDown: i + G.cols,
    ArrowUp: i - G.cols,
    PageDown: i + page,
    PageUp: i - page,
    Home: 0,
    End: G.items.length - 1,
  };
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    pick(sw);
    return;
  }
  if (!(e.key in moves)) return;
  e.preventDefault();
  const next = G.items[clamp(moves[e.key], 0, G.items.length - 1)];
  G.roving = next;
  const node = reveal(ctx, next, "nearest");
  if (node) node.focus({ preventScroll: true });
  return next;
}

/**
 * Centre the selected swatch in the grid.
 * @param {PickerContext} ctx
 */
export function scrollToSelected(ctx) {
  const sw = selectedItem(ctx);
  if (sw && ctx.el.isConnected) reveal(ctx, sw, "center");
}
