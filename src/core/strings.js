// Interface text: the English defaults every visible or ARIA string falls back to, and the formatter.
import { warnOnce } from "./diagnostics.js";

export const DEFAULT_STRINGS = {
  dialog: "Choose color",
  allColors: "All colors",
  palettes: "Swatch palettes",
  paletteTitle: "{0} · {1} colors",
  svField: "Saturation and brightness",
  svValue: "Saturation {0}%, brightness {1}%",
  hue: "Hue",
  hex: "Hex",
  hexInvalid: "Not a color: use #RGB or #RRGGBB",
  search: "Search by name or number",
  sort: "Sort",
  sortBy: "Sort by {0}",
  sort_default: "default order",
  sort_name: "name",
  sort_hue: "hue",
  sort_sat: "saturation",
  sort_light: "lightness",
  similar: "Similar to selected",
  similarShort: "Similar",
  similarBy: "Only similar {0} to selected",
  tolerance: "Similarity tolerance",
  count: "{0}/{1}",
  countLive: "{0} of {1} colors shown",
  clear: "Clear filters",
  swatches: "Swatches",
  noMatch: "No match",
  customColor: "Custom color",
  approx: "≈ {0}",
  inUse: "in use",
  chosen: "chosen",
  markInUse: "Mark in use",
  unmarkInUse: "In use — click to unmark",
  sameLightness: "Same lightness",
  lighter: "{0}% lighter",
  darker: "{0}% darker",
  sameSaturation: "Same saturation",
  moreSaturated: "{0}% more saturated",
  lessSaturated: "{0}% less saturated",
  saturatedVsGrey: "Saturated vs grey",
  compare: "Current color with new color circle, and new color with current color circle",
  compareTitle: "Compared with current (perceptual, OKLCH)",
  ok: "OK",
  cancel: "Cancel",
  outOfGamut: "Out of gamut · clamped",
  outOfGamutTitle: "This Lab value is outside sRGB; the nearest displayable color is used",
  eyedropper: "Pick color from image",
  mixerMissing: "The Mixer is not loaded",
  model_lab: "Lab",
  model_rgb: "RGB",
  model_cmyk: "CMYK",
  model_okhsl: "OKHSL",
  ch_rgb_r: "Red",
  ch_rgb_g: "Green",
  ch_rgb_b: "Blue",
  ch_lab_l: "Lab lightness",
  ch_lab_a: "Lab a (green–red)",
  ch_lab_b: "Lab b (blue–yellow)",
  ch_cmyk_c: "Cyan %",
  ch_cmyk_m: "Magenta %",
  ch_cmyk_y: "Yellow %",
  ch_cmyk_k: "Black %",
  ch_okhsl_h: "Hue",
  ch_okhsl_s: "Saturation",
  ch_okhsl_l: "Lightness",
};

/**
 * A colour model's slider labels, one string per channel ("ch_rgb_g"). The packed 0.8 form a host may
 * still give ("ch_rgb": "Red|Green|Blue") is read, with a warning, until 0.10 (D017).
 * @param {(key: string) => string} t the picker's lookup, which returns the key itself when nothing is set
 * @param {string} model
 * @param {string[]} channels the model's short channel names, e.g. ["R", "G", "B"]
 * @returns {string[]}
 */
export function channelLabels(t, model, channels) {
  const keys = channels.map((c) => `ch_${model}_${c.toLowerCase()}`),
    packedKey = "ch_" + model,
    packed = t(packedKey);
  if (packed === packedKey) return keys.map(t);
  warnOnce(packedKey, `strings.${packedKey} is deprecated and goes in 0.10: give ${keys.join(", ")} instead`);
  return packed.split("|");
}

/**
 * Fill "{0}", "{1}" … with the arguments; a missing argument becomes "".
 * @param {unknown} str
 * @param {...unknown} a
 * @returns {string}
 */
export const fmt = (str, ...a) => String(str).replace(/\{(\d)\}/g, (_, i) => String(a[Number(i)] ?? ""));
