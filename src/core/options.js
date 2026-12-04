// The options table and everything that reads it without a DOM: attribute parsing and the
// normalisation of list-valued options (sorts, filters, models, starting sort and similar).

/** @typedef {"bool" | "str" | "num" | "list" | "json"} OptionType */
/** @typedef {[attribute: string, type: OptionType, def: unknown]} OptionSpec */

import { clamp } from "../util.js";

export const MODELS = ["lab", "rgb", "cmyk", "okhsl"];
const BUILTIN_SORTS = ["default", "name", "hue", "sat", "light"];
const FILTERS = ["hue", "sat", "light"];

// name → [attribute, type, default]. Types: bool, str, num, list, json (property-only values are accepted for every option).
/** @type {Record<string, OptionSpec>} */
export const OPTIONS = {
  defaultPalette: ["default-palette", "str", null],
  only: ["only", "str", null],
  heading: ["heading", "str", null],
  showHeading: ["show-heading", "bool", true],
  showTabs: ["show-tabs", "bool", true],
  showHex: ["show-hex", "bool", true],
  showName: ["show-name", "bool", true],
  nameSource: ["name-source", "str", "xkcd"],
  showCompare: ["show-compare", "bool", true],
  confirm: ["confirm", "bool", true],
  touch: ["touch", "bool", false],
  accent: ["accent", "str", null],
  theme: ["theme", "str", "auto"],
  eyedropper: ["eyedropper", "bool", false],
  showSearch: ["show-search", "bool", true],
  sortOptions: ["sort-options", "list", BUILTIN_SORTS],
  defaultSort: ["default-sort", "str", "default"],
  filterOptions: ["filter-options", "list", FILTERS],
  similarMode: ["similar-mode", "str", "filter"],
  defaultSimilar: ["default-similar", "list", []],
  defaultTolerance: ["default-tolerance", "num", 15],
  similarBands: ["similar-bands", "json", null],
  similarUnits: ["similar-units", "str", "oklab"],
  similarTest: ["similar-test", "json", null], // property-only: (ref, swatch, filter) => boolean
  greyChroma: ["grey-chroma", "num", 0.03],
  inUseMode: ["in-use-mode", "str", "edit"],
  modelOptions: ["model-options", "list", MODELS],
  defaultModel: ["default-model", "str", "rgb"],
  // read by the optional Mixer add-on
  shape: ["shape", "str", "triangle"],
  mixMode: ["mix-mode", "str", "light"],
  lightnessBias: ["lightness-bias", "num", 100],
  lockCorners: ["lock-corners", "bool", false],
  lockPosition: ["lock-position", "bool", false],
};

/** The values a string option accepts; anything else warns once and behaves as the default (D016). */
const ENUMS = /** @type {Record<string, string[]>} */ ({
  theme: ["auto", "dark", "light"],
  nameSource: ["xkcd", "palettes", "none"],
  similarMode: ["filter", "fade"],
  similarUnits: ["oklab", "okhsl"],
  inUseMode: ["edit", "show", "off"],
  defaultModel: MODELS,
  shape: ["triangle", "square", "pentagon", "hexagon", "circle"],
  mixMode: ["light", "paint"],
});

/**
 * A message when `v` is not one of option `name`'s values, else null.
 * @param {string} name
 * @param {unknown} v
 */
export function enumProblem(name, v) {
  const ok = ENUMS[name];
  if (!ok || v == null || ok.includes(/** @type {string} */ (v))) return null;
  return `${OPTIONS[name][0]}: ${JSON.stringify(v)} is not one of ${ok.join(", ")}`;
}

/** Option name for an attribute name, or undefined. */
const BY_ATTR = new Map(Object.entries(OPTIONS).map(([name, spec]) => [spec[0], name]));
/** @param {string} attr */
export const optionForAttribute = (attr) => BY_ATTR.get(attr);

/**
 * Read an attribute value as its option type. Unparseable values give the default.
 * @param {OptionType} type
 * @param {string} raw
 * @param {unknown} def
 * @returns {unknown}
 */
export function parseAttribute(type, raw, def) {
  switch (type) {
    case "bool":
      return raw !== "false";
    case "num": {
      const n = raw.trim() === "" ? NaN : Number(raw);
      return isNaN(n) ? def : n;
    }
    case "list":
      return raw.trim() === "" || raw.trim() === "none" ? [] : raw.split(/[\s,]+/).filter(Boolean);
    case "json":
      try {
        return JSON.parse(raw);
      } catch {
        return def;
      }
    default:
      return raw;
  }
}

/**
 * A boolean set as a property reads the same way as the attribute ("false" and false are off).
 * @param {string} name
 * @param {unknown} v
 */
export function coerceProperty(name, v) {
  return OPTIONS[name][1] === "bool" && v != null ? v !== false && v !== "false" : v;
}

/**
 * @typedef {import("../../index.js").ResolvedSwatch} ResolvedSwatch
 * @typedef {{ id: string, builtin: true, label?: undefined, compare?: undefined }
 *   | { id: string, builtin?: undefined, label: string, compare: (a: ResolvedSwatch, b: ResolvedSwatch) => number }} SortOption
 */

/**
 * The sort buttons for a `sortOptions` value: built-in names and `{ id, label, compare }` objects; anything else is dropped.
 * @param {unknown} raw
 * @returns {SortOption[]}
 */
export function sortOptions(raw) {
  /** @type {SortOption[]} */
  const out = [];
  for (const o of Array.isArray(raw) ? raw : BUILTIN_SORTS) {
    if (typeof o === "string") {
      if (BUILTIN_SORTS.includes(o)) out.push({ id: o, builtin: true });
    } else if (o && o.id && typeof o.compare === "function") out.push({ id: String(o.id), label: o.label || o.id, compare: o.compare });
  }
  return out;
}

/** @param {unknown} raw */
export const filterOptions = (raw) => (Array.isArray(raw) ? raw : FILTERS).filter((f) => FILTERS.includes(f));
/** @param {unknown} raw */
export const modelOptions = (raw) => (Array.isArray(raw) ? raw : MODELS).filter((m) => MODELS.includes(m));

/**
 * Starting sort from `defaultSort` ("-hue" sorts descending). Unknown keys give the default order.
 * @param {unknown} raw
 * @param {string[]} ids the ids of the sorts on offer
 * @returns {{ key: string, dir: 1 | -1 }}
 */
export function startSort(raw, ids) {
  const s = String(raw || "default");
  const dir = s.startsWith("-") ? -1 : 1,
    key = s.replace(/^-/, "");
  return { key: key === "none" ? "default" : BUILTIN_SORTS.includes(key) || ids.includes(key) ? key : "default", dir };
}

/**
 * Starting "similar" filters from `defaultSimilar` (long names accepted) and `defaultTolerance` (clamped 3–40).
 * @param {unknown} raw
 * @param {unknown} tolerance
 * @returns {{ fH: boolean, fS: boolean, fL: boolean, tol: number | null }}
 */
export function startSimilar(raw, tolerance) {
  /** @type {Record<string, string>} */
  const long = { saturation: "sat", lightness: "light" };
  const on = new Set((Array.isArray(raw) ? raw : []).map((k) => long[k] || k));
  return { fH: on.has("hue"), fS: on.has("sat"), fL: on.has("light"), tol: toleranceOf(tolerance, null) };
}

/**
 * A tolerance clamped to 3–40, or `fallback` when it is not a number.
 * @template F
 * @param {unknown} v
 * @param {F} fallback
 * @returns {number | F}
 */
export function toleranceOf(v, fallback) {
  const t = Number(v);
  return Number.isFinite(t) ? clamp(Math.round(t), 3, 40) : fallback;
}

/**
 * The sort shown, in the `defaultSort` form ("-hue" is descending).
 * @param {{ sortKey: string, sortDir: number }} s
 */
export const sortOf = (s) => (s.sortDir < 0 ? "-" : "") + s.sortKey;

/**
 * The "similar" filters on, in the `defaultSimilar` form.
 * @param {{ fH: boolean, fS: boolean, fL: boolean }} s
 */
export const similarOf = (s) => /** @type {string[]} */ ([s.fH && "hue", s.fS && "sat", s.fL && "light"].filter(Boolean));

/**
 * Grey threshold (OKLCH chroma) from `greyChroma`; invalid values give 0.03.
 * @param {unknown} v
 */
export function greyChroma(v) {
  const g = Number(v);
  return Number.isFinite(g) && g >= 0 ? g : 0.03;
}
