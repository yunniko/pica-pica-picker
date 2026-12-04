// Interface text: the English defaults every visible or ARIA string falls back to, and the formatter.

export const DEFAULT_STRINGS = {
  dialog: "Choose color",
  allColors: "All colors",
  palettes: "Swatch palettes",
  paletteTitle: "{0} · {1} colors",
  svField: "Saturation and brightness",
  svValue: "Saturation {0}%, brightness {1}%",
  hue: "Hue",
  hex: "Hex",
  search: "Search by name or number",
  sort: "Sort",
  sortBy: "Sort by {0}",
  sort_default: "default order",
  sort_name: "name",
  sort_hue: "hue",
  sort_sat: "saturation",
  sort_light: "lightness",
  similar: "Similar to selected",
  similarBy: "Only similar {0} to selected",
  tolerance: "Similarity tolerance",
  count: "{0}/{1}",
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
  model_lab: "Lab",
  model_rgb: "RGB",
  model_cmyk: "CMYK",
  model_okhsl: "OKHSL",
  ch_rgb: "Red|Green|Blue",
  ch_lab: "Lab lightness|Lab a (green–red)|Lab b (blue–yellow)",
  ch_cmyk: "Cyan %|Magenta %|Yellow %|Black %",
  ch_okhsl: "Hue|Saturation|Lightness",
};

/**
 * Fill "{0}", "{1}" … with the arguments; a missing argument becomes "".
 * @param {unknown} str
 * @param {...unknown} a
 * @returns {string}
 */
export const fmt = (str, ...a) => String(str).replace(/\{(\d)\}/g, (_, i) => String(a[Number(i)] ?? ""));
