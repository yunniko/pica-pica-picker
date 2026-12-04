// Which swatches a search and the "similar" filters keep, and in what order the grid shows them.
import { hexToOklch, hexToOkhsl } from "../color.js";
import { hueDist, stripZeros } from "../util.js";

/** @typedef {import("./palette-model.js").NormSwatch} NormSwatch */
/** @typedef {import("./options.js").SortOption} SortOption */

const DIGITS = /^\d+$/;

/**
 * Does the swatch's name or code contain the query? A numeric query also matches numeric codes
 * by prefix with leading zeros ignored ("42" finds "0042").
 * @param {NormSwatch} c
 * @param {string} q lower-cased, trimmed query
 */
export function searchHit(c, q) {
  if (c.search.includes(q)) return true;
  return DIGITS.test(q) && !!c.codeKey && DIGITS.test(c.codeKey) && stripZeros(c.codeKey).startsWith(stripZeros(q));
}

/**
 * Search rank: 0 exact code, 1 code starting with the query, 2 anything else.
 * @param {NormSwatch} c
 * @param {string} q lower-cased, trimmed query
 */
export function codeTier(c, q) {
  const code = c.codeKey;
  if (!code) return 2;
  const num = DIGITS.test(q) && DIGITS.test(code);
  if (code === q || (num && stripZeros(code) === stripZeros(q))) return 0;
  if (code.startsWith(q) || (num && stripZeros(code).startsWith(stripZeros(q)))) return 1;
  return 2;
}

/**
 * While searching: exact codes first, then codes starting with the query, then the rest; the
 * sort order is kept inside each group.
 * @param {NormSwatch[]} list
 * @param {string} q
 */
export function byCodeTier(list, q) {
  /** @type {NormSwatch[][]} */
  const tiers = [[], [], []];
  for (const c of list) tiers[codeTier(c, q)].push(c);
  return tiers[0].concat(tiers[1], tiers[2]);
}

/**
 * @typedef {object} SimilarBands
 * @property {number} [lightness]
 * @property {number} [saturation]
 * @property {number} [hue]
 */
/**
 * @typedef {object} QueryInput
 * @property {string} sel the selected colour, the "similar" reference
 * @property {string} query raw search text ("" when search is off)
 * @property {boolean} fH
 * @property {boolean} fS
 * @property {boolean} fL
 * @property {number} tol tolerance 3–40
 * @property {number} grey chroma below which a colour counts as grey
 * @property {SimilarBands | null} bands explicit bands, overriding the tolerance
 * @property {"oklab" | "okhsl"} units
 * @property {((ref: object, swatch: NormSwatch, filter: object) => boolean) | null} test custom similarity test
 */

/**
 * Apply the search and the "similar" filters.
 * @param {NormSwatch[]} swatches
 * @param {QueryInput} o
 * @returns {{ set: Set<NormSwatch>, hits: Set<NormSwatch> | null, active: boolean, anyFilter: boolean, q: string }} `set` passes
 *   everything, `hits` only the search (null without a query)
 */
export function matchSwatches(swatches, o) {
  const ref = hexToOklch(o.sel),
    grey = o.grey;
  const q = o.query.trim().toLowerCase();
  const { fH, fS, fL } = o;
  const hsl = o.units === "okhsl",
    bands = o.bands,
    t = o.tol;
  // oklab: L 0–1, chroma, hue in degrees. okhsl: lightness 0–1, saturation 0–1, hue in turns (0–1).
  const bL = bands && bands.lightness != null ? bands.lightness : t / 100;
  const bC = bands && bands.saturation != null ? bands.saturation : hsl ? t * 0.012 : t * 0.004;
  const bH = bands && bands.hue != null ? bands.hue : hsl ? t * 0.005 : t * 1.8;
  const rh = hexToOkhsl(o.sel);
  const refInfo = { hex: o.sel, L: ref.L, C: ref.C, h: ref.h, okhsl: { h: rh[0] / 360, s: rh[1] / 100, l: rh[2] / 100 } };
  const filter = {
    hue: fH,
    saturation: fS,
    lightness: fL,
    tolerance: t,
    bands: { lightness: bL, saturation: bC, hue: bH },
    units: hsl ? "okhsl" : "oklab",
  };
  /** @type {Set<NormSwatch>} */
  const out = new Set();
  const hits = q ? new Set() : null;
  for (const c of swatches) {
    if (hits) {
      if (!searchHit(c, q)) continue;
      hits.add(c);
    }
    if (fH || fS || fL) {
      if (typeof o.test === "function") {
        if (!o.test(refInfo, c, filter)) continue;
      } else if (hsl) {
        const r = refInfo.okhsl,
          s = c.okhsl,
          dh = Math.abs(s.h - r.h) % 1;
        if (fH && (ref.C < grey ? c.C >= grey : c.C < grey || Math.min(dh, 1 - dh) > bH)) continue;
        if (fS && Math.abs(s.s - r.s) > bC) continue;
        if (fL && Math.abs(s.l - r.l) > bL) continue;
      } else {
        if (fH && (ref.C < grey ? c.C >= grey : c.C < grey || hueDist(c.h, ref.h) > bH)) continue;
        if (fS && Math.abs(c.C - ref.C) > bC) continue;
        if (fL && Math.abs(c.L - ref.L) > bL) continue;
      }
    }
    out.add(c);
  }
  return { set: out, hits, active: !!(q || fH || fS || fL), anyFilter: !!(fH || fS || fL), q };
}

/** One collator for name sorts: same order as `localeCompare`, without building one per comparison. */
const NAMES = new Intl.Collator();

/**
 * Sort a palette's swatches. Ties keep palette order; dir -1 reverses everything.
 * @param {NormSwatch[]} swatches
 * @param {string} key a built-in sort name or a custom sort id
 * @param {1 | -1} dir
 * @param {number} grey greys sort after colours by hue, dark to light
 * @param {SortOption | undefined} custom the custom sort for `key`, if it is one
 */
export function sortSwatches(swatches, key, dir, grey, custom) {
  const list = swatches.slice();
  if (custom && custom.compare) {
    const cmp = custom.compare;
    list.sort((a, b) => (cmp(a, b) || a.index - b.index) * dir);
  } else if (key === "name") list.sort((a, b) => (NAMES.compare(a.name, b.name) || a.index - b.index) * dir);
  else if (key !== "default" || dir === -1) {
    // numeric keys are computed once per swatch, not once per comparison; ties keep palette order
    /** @type {(c: NormSwatch) => number} */
    const keyOf =
      key === "hue"
        ? (c) => (c.C < grey ? 400 + c.L : c.h)
        : key === "sat"
          ? (c) => c.C
          : key === "default"
            ? () => 0 // reversed palette order
            : (c) => c.L; // light, and the fallback for a custom key without compare
    const n = list.length,
      k = new Float64Array(n),
      at = new Float64Array(n),
      order = new Uint32Array(n);
    for (let i = 0; i < n; i++) {
      k[i] = keyOf(list[i]);
      at[i] = list[i].index;
      order[i] = i;
    }
    order.sort((i, j) => (k[i] - k[j] || at[i] - at[j]) * dir);
    return Array.from(order, (i) => list[i]);
  }
  return list;
}
