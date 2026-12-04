// Value updates for the footer comparison, the hex row and the "All colors" sliders. Cheap; runs on
// every change, writing into the markup `regions.js` built.
import { compareColors, isInGamut, rgbToHex } from "../color.js";
import { html, ico, patchHtml } from "./html.js";
import { fmt } from "../core/strings.js";
import { sliderSpec } from "../core/color-models.js";
import { loadXkcd, xkcdLoaded } from "../core/names.js";

/** @typedef {import("./context.js").PickerContext} PickerContext */

/**
 * Load the XKCD names when they will be shown; the picker redraws once they arrive (D013).
 * @param {PickerContext} ctx
 */
export function loadNames(ctx) {
  if (xkcdLoaded() || waiting.has(ctx) || ctx.get("nameSource") !== "xkcd" || !ctx.get("showName")) return;
  waiting.add(ctx);
  loadXkcd().then(() => {
    waiting.delete(ctx);
    if (ctx.el.isConnected) ctx.update();
  });
}

/** Pickers already waiting for the names, so repeated calls add no second redraw. */
const waiting = new WeakSet();

/**
 * The compare chip and the lightness / saturation deltas.
 * @param {PickerContext} ctx
 */
export function updateFooter(ctx) {
  const sel = ctx.s.sel,
    cur = ctx.el.current,
    root = ctx.root;
  root.querySelectorAll(".c-sel").forEach((el) => el.setAttribute("fill", sel));
  root.querySelectorAll(".c-cur").forEach((el) => el.setAttribute("fill", cur));
  const dlEl = ctx.q(".dl");
  // rounded deltas rarely change between drag frames: patchHtml skips identical markup
  if (dlEl) {
    const cmp = compareColors(cur, sel),
      dl = cmp.lightness;
    patchHtml(
      dlEl,
      html`${ico(dl >= 0 ? "sun" : "moon", "s")}${Math.abs(dl) < 0.5
        ? ctx.t("sameLightness")
        : fmt(ctx.t(dl > 0 ? "lighter" : "darker"), Math.round(Math.abs(dl)))}`
    );
    patchHtml(ctx.q(".dc"), saturationNote(ctx, cmp));
  }
}

/**
 * Icon and text for the saturation comparison in the footer.
 * @param {PickerContext} ctx
 * @param {ReturnType<typeof compareColors>} cmp
 */
function saturationNote(ctx, cmp) {
  if (cmp.currentIsGrey)
    return cmp.nextIsGrey ? html`${ico("sat", "s")}${ctx.t("sameSaturation")}` : html`${ico("satFull", "s")}${ctx.t("saturatedVsGrey")}`;
  const p = /** @type {number} */ (cmp.saturation);
  if (Math.abs(p) < 0.5) return html`${ico("sat", "s")}${ctx.t("sameSaturation")}`;
  const n = Math.abs(p) > 999 ? ">999" : Math.round(Math.abs(p));
  return html`${ico(p > 0 ? "satFull" : "satEmpty", "s")}${fmt(ctx.t(p > 0 ? "moreSaturated" : "lessSaturated"), n)}`;
}

/** @param {PickerContext} ctx */
export function updateHexRow(ctx) {
  const s = ctx.s,
    sel = s.sel;
  const hex = ctx.q(".hex");
  // a rejected entry stays on screen, flagged, until the selection moves on
  const bad = ctx.hexError && ctx.hexError.sel === sel ? ctx.hexError.text : null;
  if (!bad) ctx.hexError = null;
  if (hex) {
    if (!bad && !ctx.focused(hex)) hex.value = sel;
    if (bad) hex.setAttribute("aria-invalid", "true");
    else hex.removeAttribute("aria-invalid");
  }
  const nm = ctx.q(".cname");
  if (nm) {
    const sw = s.selId != null ? ctx.swatchById(s.selId, s.selPal) : null;
    nm.classList.toggle("err", !!bad);
    nm.textContent = bad ? ctx.t("hexInvalid") : sw ? sw.name : ctx.el.colorName(sel);
    nm.title = bad || sw ? "" : ctx.get("nameSource") === "xkcd" ? "XKCD color survey" : "";
  }
}

/** @param {PickerContext} ctx */
export function updateSliders(ctx) {
  const s = ctx.s;
  const sv = ctx.q(".sv");
  sv.style.background = `linear-gradient(to top,#000,rgba(0,0,0,0)),linear-gradient(to right,#fff,hsl(${Math.round(s.hsv.h)},100%,50%))`;
  sv.setAttribute("aria-valuenow", String(Math.round(s.hsv.s * 100)));
  sv.setAttribute("aria-valuetext", fmt(ctx.t("svValue"), Math.round(s.hsv.s * 100), Math.round(s.hsv.v * 100)));
  const k = ctx.q(".svk");
  k.style.left = s.hsv.s * 100 + "%";
  k.style.top = (1 - s.hsv.v) * 100 + "%";
  ctx.q(".hue .knob").style.left = (s.hsv.h / 359) * 100 + "%";
  const hin = ctx.q(".huein");
  if (!ctx.focused(hin)) hin.value = Math.round(s.hsv.h);
  updateHexRow(ctx);

  const sp = sliderSpec(ctx.model(), s);
  if (!sp) return;
  const g = ctx.q(".gamut");
  // Only Lab values the person set can leave sRGB; rounding a real colour's Lab must not raise the flag.
  if (g) g.classList.toggle("invisible", !(ctx.model() === "lab" && s.labRaw && !isInGamut(sp.toRgb(s.labRaw))));
  sp.vals.forEach((val, i) => {
    const [lo, hi] = sp.ranges[i];
    const wrap = /** @type {HTMLElement | null} */ (ctx.root.querySelector(`.slider[data-i="${i}"]`));
    if (!wrap) return;
    const stops = Array.from({ length: sp.samples }, (_, j) => {
      const v = sp.vals.slice();
      v[i] = lo + ((hi - lo) * j) / (sp.samples - 1);
      return rgbToHex(sp.toRgb(v));
    });
    /** @type {HTMLElement} */ (wrap.querySelector(".bar")).style.background = `linear-gradient(90deg,${stops.join(",")})`;
    /** @type {HTMLElement} */ (wrap.querySelector(".knob")).style.left = ((val - lo) / (hi - lo)) * 100 + "%";
    const shown = sp.round ? Math.round(val) : val;
    for (const el of wrap.querySelectorAll("input")) {
      el.min = String(lo);
      el.max = String(hi);
      if (!ctx.focused(el)) el.value = String(shown);
    }
  });
}
