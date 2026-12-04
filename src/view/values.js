// Value updates for the footer comparison, the hex row and the "All colors" sliders. Cheap; runs on
// every change, writing into the markup `template.js` built.
import { compareColors, isInGamut, rgbToHex } from "../color.js";
import { icon } from "../icons.js";
import { esc } from "../util.js";
import { fmt } from "../core/strings.js";
import { sliderSpec } from "../core/color-models.js";

/** @typedef {import("./context.js").PickerContext} PickerContext */

/**
 * The compare chip and the lightness / saturation deltas.
 * @param {PickerContext} ctx
 */
export function updateFooter(ctx) {
  const sel = ctx.s.sel,
    cur = ctx.el.current,
    root = ctx.root;
  // footer
  root.querySelectorAll(".c-sel").forEach((el) => el.setAttribute("fill", sel));
  root.querySelectorAll(".c-cur").forEach((el) => el.setAttribute("fill", cur));
  const dlEl = ctx.q(".dl");
  if (dlEl) {
    const cmp = compareColors(cur, sel),
      dl = cmp.lightness;
    dlEl.innerHTML =
      icon(dl >= 0 ? "sun" : "moon", "s") +
      esc(Math.abs(dl) < 0.5 ? ctx.t("sameLightness") : fmt(ctx.t(dl > 0 ? "lighter" : "darker"), Math.round(Math.abs(dl))));
    let ct, ci;
    if (cmp.currentIsGrey) {
      ct = cmp.nextIsGrey ? ctx.t("sameSaturation") : ctx.t("saturatedVsGrey");
      ci = cmp.nextIsGrey ? "sat" : "satFull";
    } else {
      const p = cmp.saturation,
        n = Math.abs(p) > 999 ? ">999" : Math.round(Math.abs(p));
      ct = Math.abs(p) < 0.5 ? ctx.t("sameSaturation") : fmt(ctx.t(p > 0 ? "moreSaturated" : "lessSaturated"), n);
      ci = Math.abs(p) < 0.5 ? "sat" : p > 0 ? "satFull" : "satEmpty";
    }
    ctx.q(".dc").innerHTML = icon(ci, "s") + esc(ct);
  }
}

/** @param {PickerContext} ctx */
export function updateHexRow(ctx) {
  const s = ctx.s,
    sel = s.sel;
  const hex = ctx.q(".hex");
  if (hex && !ctx.focused(hex)) hex.value = sel;
  const nm = ctx.q(".cname");
  if (nm) {
    const sw = s.selId != null ? ctx.swatchById(s.selId, s.selPal) : null;
    nm.textContent = sw ? sw.name : ctx.el.colorName(sel);
    nm.title = sw ? "" : ctx.get("nameSource") === "xkcd" ? "XKCD color survey" : "";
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
    const wrap = ctx.root.querySelector(`.slider[data-i="${i}"]`);
    if (!wrap) return;
    const stops = Array.from({ length: sp.samples }, (_, j) => {
      const v = sp.vals.slice();
      v[i] = lo + ((hi - lo) * j) / (sp.samples - 1);
      return rgbToHex(sp.toRgb(v));
    });
    wrap.querySelector(".bar").style.background = `linear-gradient(90deg,${stops.join(",")})`;
    wrap.querySelector(".knob").style.left = ((val - lo) / (hi - lo)) * 100 + "%";
    const shown = sp.round ? Math.round(val) : val;
    for (const el of wrap.querySelectorAll("input")) {
      el.min = lo;
      el.max = hi;
      if (!ctx.focused(el)) el.value = shown;
    }
  });
}
