// The picker's markup for one layout (tabs, the active view and the footer), as an HTML string.
// Every interpolated value is escaped; icons are trusted markup.
import { icon } from "../icons.js";
import { esc, setHtml } from "../util.js";
import { fmt } from "../core/strings.js";
import { CHANNELS } from "../core/color-models.js";
import { STYLE } from "./styles.js";
import { registry } from "./context.js";

/** @typedef {import("./context.js").PickerContext} PickerContext */

/**
 * @param {PickerContext} ctx
 * @returns {{ mode: "all" | "mixer" | "sw", model: string | null }}
 */
export function renderShell(ctx) {
  const T = (/** @type {string} */ k) => esc(ctx.t(k));
  const lk = ctx.lock(),
    mode = ctx.mode(),
    model = ctx.model();
  const headingText = !ctx.get("showHeading") ? "" : (ctx.get("heading") ?? (lk && lk.label) ?? "");
  const pal = ctx.activePalette();
  const showTabs = !lk && ctx.get("showTabs");
  const mixer = registry.mixer;
  const eyedrop = ctx.get("eyedropper")
    ? `<button data-act="eyedropper" class="eyedrop" aria-label="${T("eyedropper")}" title="${T("eyedropper")}">${icon("pipette")}</button>`
    : "";
  const top = showTabs
    ? `
      <div class="tabs" role="tablist" aria-label="${T("dialog")}">
        <button class="tab icon" role="tab" data-act="tab-all" aria-selected="${mode === "all"}" aria-label="${T("allColors")}" title="${T("allColors")}">${icon("sliders")}</button>
        ${mixer ? `<button class="tab icon" role="tab" data-act="tab-mixer" aria-selected="${mode === "mixer"}" aria-label="${esc(mixer.label || "Mixer")}" title="${esc(mixer.title || mixer.label || "Mixer")}">${icon("shapes")}</button>` : ""}
        <span class="divider" aria-hidden="true"></span>
        <div class="strip" aria-label="${T("palettes")}">
          ${ctx
            .palettes()
            .map(
              (p) =>
                `<button class="tab" role="tab" data-act="tab-pal" data-id="${esc(p.id)}" aria-selected="${mode === "sw" && p.id === pal.id}" title="${esc(fmt(ctx.t("paletteTitle"), p.name, p.swatches.length))}">${esc(p.name)}</button>`
            )
            .join("")}
        </div>
        ${eyedrop}
      </div>`
    : eyedrop
      ? `<div class="tabs"><span class="spacer"></span>${eyedrop}</div>`
      : "";

  const showHex = ctx.get("showHex"),
    showName = ctx.get("showName");
  const hexrow =
    showHex || showName
      ? `<div class="hexrow">${showHex ? `<input class="hex" spellcheck="false" aria-label="${T("hex")}">` : ""}${showName ? '<span class="cname"></span>' : ""}</div>`
      : "";
  let body = "";
  if (mode === "all") {
    const models = ctx.models(),
      showModelTabs = !(lk && lk.model) && models.length > 1;
    const labels = model ? ctx.t("ch_" + model).split("|") : [];
    const short = (model && CHANNELS[model]) || [];
    body = `
        <section class="sec">
          <div class="sv" tabindex="0" role="slider" aria-label="${T("svField")}" aria-valuemin="0" aria-valuemax="100"><div class="svk"></div></div>
          <div class="track hue"><div class="bar"></div><div class="knob"></div><input type="range" class="huein" min="0" max="359" aria-label="${T("hue")}"></div>
          ${hexrow}
          ${
            model && (showModelTabs || model === "lab")
              ? `<div class="row models">
            ${showModelTabs ? models.map((m) => `<button class="seg" data-act="model" data-model="${m}" aria-pressed="${m === model}">${T("model_" + m)}</button>`).join("") : ""}
            <span class="gamut invisible" title="${T("outOfGamutTitle")}">${T("outOfGamut")}</span>
          </div>`
              : ""
          }
          ${short
            .map(
              (l, i) => `
            <div class="slider" data-i="${i}">
              <span class="lbl" aria-hidden="true">${l}</span>
              <div class="track"><div class="bar"></div><div class="knob"></div><input type="range" class="sr" data-i="${i}" step="1" aria-label="${esc(labels[i] || l)}"></div>
              <input type="number" class="num" data-i="${i}" aria-label="${esc(labels[i] || l)}">
            </div>`
            )
            .join("")}
        </section>`;
  } else if (mode === "mixer") {
    body = `<section class="sec"><div class="mixer-host sec"></div>${hexrow}</section>`;
  } else {
    const sorts = ctx.sorts(),
      filters = ctx.filters(),
      showSearch = ctx.get("showSearch");
    const bands = ctx.get("similarBands");
    const sortIcon = /** @type {Record<string, string>} */ ({ default: "list", name: "alpha", hue: "hue", sat: "sat", light: "sun" });
    const fIcon = /** @type {Record<string, string>} */ ({ hue: "hue", sat: "sat", light: "sun" }),
      fWord = /** @type {Record<string, string>} */ ({ hue: "sort_hue", sat: "sort_sat", light: "sort_light" });
    const inUseEdit = ctx.get("inUseMode") === "edit";
    body = `
        <section class="sec">
          ${showSearch ? `<div class="search">${icon("search")}<input type="search" class="q" placeholder="${T("search")}" aria-label="${T("search")}"></div>` : ""}
          ${
            sorts.length || filters.length || showSearch
              ? `<div class="row">
            ${sorts.length ? `<span class="lead" title="${T("sort")}">${icon("sort")}</span>` : ""}
            ${sorts
              .map((so) => {
                const word = so.builtin ? ctx.t("sort_" + so.id) : so.label;
                return `<button class="seg" data-act="sort" data-key="${esc(so.id)}" data-icon="${so.builtin ? sortIcon[so.id] : ""}" data-label="${so.builtin ? "" : esc(so.label)}" aria-label="${esc(fmt(ctx.t("sortBy"), word))}" title="${esc(fmt(ctx.t("sortBy"), word))}"></button>`;
              })
              .join("")}
            <span class="count mono" aria-live="polite"></span>
            <button class="clear invisible" data-act="clear" aria-label="${T("clear")}" title="${T("clear")}">${icon("close")}</button>
          </div>`
              : ""
          }
          ${
            filters.length
              ? `<div class="row">
            <span class="lead" title="${T("similar")}">${icon("filter")}</span>
            ${filters.map((f) => `<button class="seg" data-act="sim" data-key="${f}" aria-label="${esc(fmt(ctx.t("similarBy"), ctx.t(fWord[f])))}" title="${esc(fmt(ctx.t("similarBy"), ctx.t(fWord[f])))}">${icon(fIcon[f])}</button>`).join("")}
            ${bands ? "" : `<input type="range" class="tol" min="3" max="40" aria-label="${T("tolerance")}" title="${T("tolerance")}"><span class="tolv mono muted"></span>`}
          </div>`
              : ""
          }
          <div class="grid" role="listbox" aria-label="${T("swatches")}"></div>
          <div class="info"><span class="isw"></span><span class="iname"${showName ? "" : " hidden"}></span>
            ${inUseEdit ? `<button class="iuse" data-act="use">${icon("bookmark")}</button>` : ""}</div>
        </section>`;
  }

  const showCompare = ctx.get("showCompare"),
    confirm = ctx.get("confirm");
  const footer =
    showCompare || confirm
      ? `
      <footer>
        ${
          showCompare
            ? `<svg class="chip" viewBox="0 0 48 24" role="img" aria-label="${T("compare")}">
          <rect class="c-cur" x="0" y="0" width="24" height="24"></rect><rect class="c-sel" x="24" y="0" width="24" height="24"></rect>
          <circle class="c-sel" cx="12" cy="12" r="6.5"></circle><circle class="c-cur" cx="36" cy="12" r="6.5"></circle>
          <rect x="0.5" y="0.5" width="47" height="23" fill="none" stroke="rgba(255,255,255,.18)"></rect>
        </svg>
        <div class="deltas" title="${T("compareTitle")}"><span class="dl"></span><span class="dc"></span></div>`
            : '<span class="spacer"></span>'
        }
        ${
          confirm
            ? `<button data-act="cancel" aria-label="${T("cancel")}" title="${T("cancel")}">${icon("close")}</button>
        <button class="ok" data-act="ok">${icon("check")}${T("ok")}</button>`
            : ""
        }
      </footer>`
      : "";

  const html = `<style>${STYLE}</style>
      <div class="root" role="group" aria-label="${T("dialog")}">
        ${headingText ? `<div class="heading">${esc(headingText)}</div>` : ""}
        ${top}${body}${footer}
      </div>`;
  setHtml(ctx.root, html);
  return { mode, model };
}
