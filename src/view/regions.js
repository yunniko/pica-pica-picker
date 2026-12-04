// Markup for each region of the shell (D012). A region is rebuilt only when its signature (the
// structural inputs below, plus the strings version, which the shell adds) changes; values are written
// by the update functions, never here. `mount` wires what a fresh copy of the region needs.
import { html, ico } from "./html.js";
import { attachGrid } from "./grid.js";
import { fmt } from "../core/strings.js";
import { CHANNELS } from "../core/color-models.js";
import { registry } from "./context.js";

/** @typedef {import("./context.js").PickerContext} PickerContext */
/** @typedef {{ sig: string, markup: () => import("./html.js").Raw, mount?: (host: HTMLElement) => void }} RegionSpec */

const SORT_ICON = /** @type {Record<string, string>} */ ({ default: "list", name: "alpha", hue: "hue", sat: "sat", light: "sun" });
const FILTER_ICON = /** @type {Record<string, string>} */ ({ hue: "hue", sat: "sat", light: "sun" });
const FILTER_WORD = /** @type {Record<string, string>} */ ({ hue: "sort_hue", sat: "sort_sat", light: "sort_light" });

/** @param {PickerContext} ctx @returns {RegionSpec} */
export function headRegion(ctx) {
  const lk = ctx.lock();
  const text = !ctx.get("showHeading") ? "" : (ctx.get("heading") ?? (lk && lk.label) ?? "");
  return { sig: text, markup: () => (text ? html`<div class="heading">${text}</div>` : html``) };
}

/** @param {PickerContext} ctx @returns {RegionSpec} */
export function topRegion(ctx) {
  const lk = ctx.lock(),
    showTabs = !lk && !!ctx.get("showTabs"),
    eye = !!ctx.get("eyedropper"),
    mixer = registry.mixer,
    pals = showTabs ? ctx.palettes() : [];
  const sig = [showTabs, eye, mixer && mixer.label, ...pals.map((p) => p.id + "\u0001" + p.name + "\u0001" + p.swatches.length)].join(
    "\u0002"
  );
  const eyeBtn = () =>
    eye
      ? html`<button data-act="eyedropper" class="eyedrop" aria-label="${ctx.t("eyedropper")}" title="${ctx.t("eyedropper")}">
          ${ico("pipette")}
        </button>`
      : "";
  return {
    sig,
    markup: () =>
      showTabs
        ? html`<div class="tabs">
            <div class="tablist" role="tablist" aria-label="${ctx.t("dialog")}" data-rove="tabs">
              <button
                class="tab icon"
                role="tab"
                id="t-all"
                aria-controls="p-all"
                data-act="tab-all"
                aria-label="${ctx.t("allColors")}"
                title="${ctx.t("allColors")}"
              >
                ${ico("sliders")}
              </button>
              ${mixer
                ? html`<button
                    class="tab icon"
                    role="tab"
                    id="t-mixer"
                    aria-controls="p-mixer"
                    data-act="tab-mixer"
                    aria-label="${mixer.label || "Mixer"}"
                    title="${mixer.title || mixer.label || "Mixer"}"
                  >
                    ${ico("shapes")}
                  </button>`
                : ""}
              <span class="divider" aria-hidden="true"></span>
              <div class="strip" role="none">
                ${pals.map(
                  (p, i) =>
                    html`<button
                      class="tab"
                      role="tab"
                      id="${"t-p" + i}"
                      aria-controls="p-sw"
                      data-act="tab-pal"
                      data-id="${p.id}"
                      title="${fmt(ctx.t("paletteTitle"), p.name, p.swatches.length)}"
                    >
                      ${p.name}
                    </button>`
                )}
              </div>
            </div>
            ${eyeBtn()}
          </div>`
        : eye
          ? html`<div class="tabs"><span class="spacer"></span>${eyeBtn()}</div>`
          : html``,
    mount: (host) => {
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
    },
  };
}

/** @param {PickerContext} ctx @returns {RegionSpec} */
export function allPanel(ctx) {
  const lk = ctx.lock(),
    model = ctx.model(),
    models = ctx.models();
  const showModelTabs = !(lk && lk.model) && models.length > 1;
  const sig = [model, showModelTabs, models.join(" ")].join("|");
  return {
    sig,
    markup: () => {
      const labels = model ? ctx.t("ch_" + model).split("|") : [];
      const short = (model && CHANNELS[model]) || [];
      return html`<div class="sv" tabindex="0" role="slider" aria-label="${ctx.t("svField")}" aria-valuemin="0" aria-valuemax="100">
          <div class="svk"></div>
        </div>
        <div class="track hue">
          <div class="bar"></div>
          <div class="knob"></div>
          <input type="range" class="huein" min="0" max="359" aria-label="${ctx.t("hue")}" />
        </div>
        <div class="hexslot"></div>
        ${model && (showModelTabs || model === "lab")
          ? html`<div class="row models" ${showModelTabs ? html`role="group" aria-label="${ctx.t("model")}" data-rove="model"` : ""}>
              ${showModelTabs
                ? models.map((m) => html`<button class="seg" data-act="model" data-model="${m}">${ctx.t("model_" + m)}</button>`)
                : ""}
              <span class="gamut invisible" title="${ctx.t("outOfGamutTitle")}">${ctx.t("outOfGamut")}</span>
            </div>`
          : ""}
        ${short.map(
          (l, i) =>
            html`<div class="slider" data-i="${i}">
              <span class="lbl" aria-hidden="true">${l}</span>
              <div class="track">
                <div class="bar"></div>
                <div class="knob"></div>
                <input type="range" class="sr" data-i="${i}" step="1" aria-label="${labels[i] || l}" />
              </div>
              <input type="number" class="num" data-i="${i}" aria-label="${labels[i] || l}" />
            </div>`
        )}`;
    },
  };
}

/** @param {PickerContext} ctx @returns {RegionSpec} */
export function mixerPanel(ctx) {
  const mixer = registry.mixer;
  return {
    // the Mixer reads these when it is built: a change rebuilds it (its corners live on in ctx.mixerCorners)
    sig: mixer ? ["shape", "mixMode", "lockCorners", "lockPosition", "touch"].map((k) => String(ctx.get(k))).join("|") : "-",
    markup: () =>
      mixer
        ? html`<div class="mixer-host sec"></div>
            <div class="hexslot"></div>`
        : html`<p class="placeholder">${ctx.t("mixerMissing")}</p>`,
    mount: (host) => {
      ctx.mixer?.destroy?.();
      const mh = host.querySelector(".mixer-host");
      ctx.mixer =
        mixer && mh
          ? mixer.mount(
              /** @type {import("./context.js").ContextOwner} */ (/** @type {unknown} */ (ctx.el)),
              /** @type {HTMLElement} */ (mh)
            )
          : null;
    },
  };
}

/** @param {PickerContext} ctx @returns {RegionSpec} */
export function swPanel(ctx) {
  const sorts = ctx.sorts(),
    filters = ctx.filters(),
    showSearch = !!ctx.get("showSearch"),
    bands = !!ctx.get("similarBands"),
    inUseEdit = ctx.get("inUseMode") === "edit",
    showName = !!ctx.get("showName");
  const sig = [showSearch, bands, inUseEdit, showName, filters.join(" "), ...sorts.map((so) => so.id + "\u0001" + (so.label || ""))].join(
    "\u0002"
  );
  return {
    sig,
    markup: () =>
      html`${showSearch
          ? html`<div class="search">
              ${ico("search")}<input type="search" class="q" placeholder="${ctx.t("search")}" aria-label="${ctx.t("search")}" />
            </div>`
          : ""}
        ${sorts.length || showSearch
          ? html`<div class="row">
              ${sorts.length
                ? html`<span class="lead" id="l-sort">${ctx.t("sort")}</span>
                    <span class="grp" role="group" aria-labelledby="l-sort" data-rove="sort">
                      ${sorts.map((so) => {
                        const word = so.builtin ? ctx.t("sort_" + so.id) : so.label;
                        return html`<button
                          class="seg"
                          data-act="sort"
                          data-key="${so.id}"
                          data-icon="${so.builtin ? SORT_ICON[so.id] : ""}"
                          data-label="${so.builtin ? "" : so.label}"
                          aria-label="${fmt(ctx.t("sortBy"), word)}"
                          title="${fmt(ctx.t("sortBy"), word)}"
                        ></button>`;
                      })}
                    </span>`
                : ""}
              <span class="count mono" aria-hidden="true"></span><span class="vh live" aria-live="polite"></span>
              <button class="clear invisible" data-act="clear" aria-label="${ctx.t("clear")}" title="${ctx.t("clear")}">
                ${ico("close")}
              </button>
            </div>`
          : ""}
        ${filters.length
          ? html`<div class="row">
              <span class="lead" id="l-sim" title="${ctx.t("similar")}">${ctx.t("similarShort")}</span>
              <span class="grp" role="group" aria-labelledby="l-sim" data-rove="sim">
                ${filters.map(
                  (f) =>
                    html`<button
                      class="seg"
                      data-act="sim"
                      data-key="${f}"
                      aria-label="${fmt(ctx.t("similarBy"), ctx.t(FILTER_WORD[f]))}"
                      title="${fmt(ctx.t("similarBy"), ctx.t(FILTER_WORD[f]))}"
                    >
                      ${ico(FILTER_ICON[f])}
                    </button>`
                )}
              </span>
              ${bands
                ? ""
                : html`<input
                      type="range"
                      class="tol"
                      min="3"
                      max="40"
                      aria-label="${ctx.t("tolerance")}"
                      title="${ctx.t("tolerance")}"
                    /><span class="tolv mono muted" aria-hidden="true"></span>`}
            </div>`
          : ""}
        <div class="grid" role="listbox" aria-label="${ctx.t("swatches")}">
          <div class="win" role="none"></div>
          <div class="probe" aria-hidden="true"></div>
          <div class="empty" hidden>${ctx.t("noMatch")}</div>
        </div>
        <div class="info">
          <span class="isw"></span><span class="iname" ${showName ? "" : html`hidden`}></span> ${inUseEdit
            ? html`<button class="iuse" data-act="use">${ico("bookmark")}</button>`
            : ""}
        </div>`,
    mount: (host) => {
      const g = host.querySelector(".grid");
      if (g) attachGrid(ctx, /** @type {HTMLElement} */ (g));
    },
  };
}

/** @param {PickerContext} ctx @returns {RegionSpec} */
export function hexRegion(ctx) {
  const showHex = !!ctx.get("showHex"),
    showName = !!ctx.get("showName");
  return {
    sig: [showHex, showName].join("|"),
    markup: () =>
      showHex || showName
        ? html`<div class="hexrow">
            ${showHex
              ? html`<input class="hex" spellcheck="false" autocomplete="off" aria-label="${ctx.t("hex")}" aria-describedby="cname" />`
              : ""}${showName ? html`<span class="cname" id="cname"></span>` : ""}
          </div>`
        : html``,
  };
}

/** @param {PickerContext} ctx @returns {RegionSpec} */
export function footRegion(ctx) {
  const showCompare = !!ctx.get("showCompare"),
    confirm = !!ctx.get("confirm");
  return {
    sig: [showCompare, confirm].join("|"),
    markup: () =>
      showCompare || confirm
        ? html`<div class="foot">
            ${showCompare
              ? html`<svg class="chip" viewBox="0 0 48 24" role="img" aria-label="${ctx.t("compare")}">
                    <rect class="c-cur" x="0" y="0" width="24" height="24"></rect>
                    <rect class="c-sel" x="24" y="0" width="24" height="24"></rect>
                    <circle class="c-sel" cx="12" cy="12" r="6.5"></circle>
                    <circle class="c-cur" cx="36" cy="12" r="6.5"></circle>
                    <rect class="frame" x="0.5" y="0.5" width="47" height="23"></rect>
                  </svg>
                  <div class="deltas" title="${ctx.t("compareTitle")}"><span class="dl"></span><span class="dc"></span></div>`
              : html`<span class="spacer"></span>`}
            ${confirm
              ? html`<button data-act="cancel" aria-label="${ctx.t("cancel")}" title="${ctx.t("cancel")}">${ico("close")}</button>
                  <button class="ok" data-act="ok" aria-keyshortcuts="Control+Enter Meta+Enter">${ico("check")}${ctx.t("ok")}</button>`
              : ""}
          </div>`
        : html``,
  };
}
