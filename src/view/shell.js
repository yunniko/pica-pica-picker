// The persistent shell (D012): the root and its regions are built once; `syncShell` rebuilds only a
// region whose signature changed, restoring focus by key, and shows the panel for the current mode.
// Panels are created on first visit and then hidden, never destroyed.
import { html, setHtml } from "./html.js";
import { sheet } from "./styles.js";
import { registry } from "./context.js";
import { headRegion, topRegion, allPanel, mixerPanel, swPanel, hexRegion, footRegion } from "./regions.js";
import { attachGrid } from "./grid.js";

/** @typedef {import("./context.js").PickerContext} PickerContext */
/** @typedef {"head" | "top" | "all" | "mixer" | "sw" | "hex" | "foot"} RegionName */

const REGIONS = /** @type {Record<RegionName, (ctx: PickerContext) => import("./regions.js").RegionSpec>} */ ({
  head: headRegion,
  top: topRegion,
  all: allPanel,
  mixer: mixerPanel,
  sw: swPanel,
  hex: hexRegion,
  foot: footRegion,
});
const PANELS = /** @type {const} */ (["all", "mixer", "sw"]);

/** @type {WeakMap<PickerContext, { el: Record<string, HTMLElement>, sig: Record<string, string | undefined> }>} */
const SHELLS = new WeakMap();

/**
 * A stable key for a focusable control, so focus can return to its rebuilt twin.
 * @param {Element} el
 */
const focusKey = (el) =>
  el instanceof HTMLElement
    ? [el.dataset.act || el.className, el.dataset.key || el.dataset.id || el.dataset.model || el.dataset.i || ""].join(":")
    : "";

/**
 * Build the root once.
 * @param {PickerContext} ctx
 */
function shellOf(ctx) {
  let sh = SHELLS.get(ctx);
  if (sh) return sh;
  ctx.root.adoptedStyleSheets = [sheet()];
  setHtml(
    ctx.root,
    html`<div class="root" role="group">
      <div class="rg" data-r="head"></div>
      <div class="rg" data-r="top"></div>
      <section class="sec" data-r="all" id="p-all" hidden></section>
      <section class="sec" data-r="mixer" id="p-mixer" hidden></section>
      <section class="sec" data-r="sw" id="p-sw" hidden></section>
      <div class="rg" data-r="foot"></div>
    </div>`
  );
  /** @type {Record<string, HTMLElement>} */
  const el = {};
  for (const r of ctx.root.querySelectorAll("[data-r]"))
    el[/** @type {HTMLElement} */ (r).dataset.r || ""] = /** @type {HTMLElement} */ (r);
  el.hex = document.createElement("div");
  el.hex.className = "rg";
  sh = { el, sig: {} };
  SHELLS.set(ctx, sh);
  return sh;
}

/**
 * Rebuild a region if its signature changed. Returns true when it did.
 * @param {PickerContext} ctx
 * @param {RegionName} name
 */
function syncRegion(ctx, name) {
  const sh = shellOf(ctx),
    spec = REGIONS[name](ctx),
    host = sh.el[name];
  if (sh.sig[name] === spec.sig) return false;
  sh.sig[name] = spec.sig;
  const active = ctx.root.activeElement,
    key = active && host.contains(active) ? focusKey(active) : null;
  // the hex row lives inside a panel; take it out before that panel's markup is replaced
  if (name !== "hex" && host.contains(sh.el.hex)) sh.el.hex.remove();
  setHtml(host, spec.markup());
  if (name === "sw") {
    const g = host.querySelector(".grid");
    if (g) attachGrid(ctx, /** @type {HTMLElement} */ (g));
  }
  if (name === "top") {
    // a vertical wheel scrolls the palette strip sideways; not delegated, so the grid's wheel stays passive
    const strip = host.querySelector(".strip");
    if (strip)
      strip.addEventListener(
        "wheel",
        (ev) => {
          const e = /** @type {WheelEvent} */ (ev);
          if (strip.scrollWidth > strip.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
            strip.scrollLeft += e.deltaY;
            e.preventDefault();
          }
        },
        { passive: false }
      );
  }
  if (name === "mixer") {
    ctx.mixer?.destroy?.();
    const mh = host.querySelector(".mixer-host");
    ctx.mixer =
      registry.mixer && mh
        ? registry.mixer.mount(
            /** @type {import("./context.js").ContextOwner} */ (/** @type {unknown} */ (ctx.el)),
            /** @type {HTMLElement} */ (mh)
          )
        : null;
  }
  if (key) {
    const twin = [...host.querySelectorAll("button, input, [tabindex]")].find((e) => focusKey(e) === key);
    if (twin instanceof HTMLElement) twin.focus();
  }
  return true;
}

/**
 * Bring the shell's structure up to date for the current options and mode.
 * @param {PickerContext} ctx
 * @returns {{ mode: "all" | "mixer" | "sw", model: string | null }}
 */
export function syncShell(ctx) {
  const sh = shellOf(ctx),
    mode = ctx.mode();
  const root = /** @type {HTMLElement} */ (sh.el.head.parentElement);
  root.setAttribute("aria-label", ctx.t("dialog"));
  syncRegion(ctx, "head");
  syncRegion(ctx, "top");
  syncRegion(ctx, mode);
  syncRegion(ctx, "hex");
  syncRegion(ctx, "foot");
  const hasTabs = !!ctx.root.querySelector('[role="tab"]');
  for (const p of PANELS) {
    const el = sh.el[p];
    el.hidden = p !== mode;
    if (hasTabs) {
      el.setAttribute("role", "tabpanel");
      el.setAttribute("aria-labelledby", p === "sw" ? "t-p" + ctx.palettes().indexOf(ctx.activePalette()) : "t-" + p);
    } else {
      el.removeAttribute("role");
      el.removeAttribute("aria-labelledby");
    }
  }
  // the one hex row goes into the visible panel's slot
  const slot = sh.el[mode].querySelector(".hexslot");
  if (slot && sh.el.hex.parentElement !== slot) slot.appendChild(sh.el.hex);
  return { mode, model: ctx.model() };
}
