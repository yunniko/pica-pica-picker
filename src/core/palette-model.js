// Palettes as the picker uses them: normalised once per palette object, with precomputed OKLCH and
// OKHSL, malformed entries skipped with a warning, and palette ids made unique.
import { normalizeHex, hexToOklch, hexToOkhsl } from "../color.js";
import { warn } from "./diagnostics.js";

/** @typedef {import("../../index.js").Palette} Palette */

/**
 * A swatch after normalisation (the `ResolvedSwatch` custom sorts receive, plus search keys).
 * @typedef {object} NormSwatch
 * @property {string} id
 * @property {string} name
 * @property {string} hex
 * @property {string} code
 * @property {number} index position in the palette as given
 * @property {string} paletteId
 * @property {number} L OKLCH lightness 0–1
 * @property {number} C OKLCH chroma
 * @property {number} h OKLCH hue in degrees
 * @property {{ h: number, s: number, l: number }} okhsl hue in turns, saturation and lightness 0–1
 * @property {string} search lower-cased "name\u0001code"
 * @property {string} codeKey lower-cased, trimmed code
 */
/** @typedef {{ id: string, name: string, swatches: NormSwatch[], raw: object }} NormPalette */

/** @type {WeakMap<object, NormPalette>} */
const NORM = new WeakMap();

/**
 * Normalise one palette (cached per palette object; `forget` drops the cache entry).
 * @param {any} p a palette object as given by the host
 * @param {number} pi its position, for the default id
 * @returns {NormPalette}
 */
export function normPalette(p, pi) {
  const cached = NORM.get(p);
  if (cached) return cached;
  const id = p.id != null ? String(p.id) : "palette-" + pi;
  let src = p.swatches || p.colors || [];
  if (!Array.isArray(src)) {
    warn(`palette "${id}": swatches must be an array; ignored`);
    src = [];
  }
  /** @type {NormSwatch[]} */
  const swatches = [];
  src.forEach((/** @type {any} */ c, /** @type {number} */ index) => {
    if (!c || typeof c !== "object") return warn(`palette "${id}": swatch ${index} is not an object; skipped`);
    const hex = normalizeHex(c.hex);
    if (!hex) return warn(`palette "${id}": swatch ${index} has no valid hex (${JSON.stringify(c.hex)}); skipped`);
    const o = hexToOklch(hex),
      hs = hexToOkhsl(hex);
    swatches.push({
      okhsl: { h: hs[0] / 360, s: hs[1] / 100, l: hs[2] / 100 },
      id: c.id != null ? String(c.id) : hex,
      name: c.name != null ? String(c.name) : hex,
      hex,
      code: c.code != null ? String(c.code) : "",
      index,
      paletteId: id,
      L: o.L,
      C: o.C,
      h: o.h,
      search: (String(c.name ?? "") + "\u0001" + String(c.code ?? "")).toLowerCase(),
      codeKey: String(c.code ?? "")
        .trim()
        .toLowerCase(),
    });
  });
  const n = { id, name: p.name != null ? String(p.name) : id, swatches, raw: p };
  NORM.set(p, n);
  return n;
}

/**
 * Drop cached normalisations, so mutated palette objects are read again.
 * @param {object[]} palettes
 */
export const forget = (palettes) => palettes.forEach((p) => NORM.delete(p));

/**
 * Validate a `palettes` property value: non-objects are skipped with a warning. An array (even empty)
 * is used as given; null, or anything that is not an array, means "use the built-in palettes" (D010).
 * @param {unknown} v
 * @returns {object[] | null}
 */
export function acceptPalettes(v) {
  const list = Array.isArray(v) ? v.filter((p) => p && typeof p === "object") : null;
  if (v != null && !Array.isArray(v)) warn("palettes must be an array; using the built-in palettes");
  else if (list && Array.isArray(v) && list.length !== v.length) warn("palettes: entries that are not objects were skipped");
  return list;
}

/**
 * Normalise a palette list. Tabs and event paletteIds need unique ids: a repeat gets its position appended.
 * @param {object[]} src
 * @returns {NormPalette[]}
 */
export function normalizePalettes(src) {
  const seen = new Set();
  return src.map((p, i) => {
    const n = normPalette(p, i);
    if (!seen.has(n.id)) return seen.add(n.id), n;
    const id = n.id + "-" + i;
    warn(`palettes: id "${n.id}" is used twice; the palette at index ${i} is "${id}"`);
    seen.add(id);
    return { ...n, id, swatches: n.swatches.map((c) => ({ ...c, paletteId: id })) };
  });
}

/** @type {WeakMap<NormPalette, Map<string, NormSwatch>>} */
const BY_HEX = new WeakMap();
/**
 * The first swatch with this hex in one palette, through a map built once per normalised palette.
 * @param {NormPalette} p
 * @param {string} hex
 */
function inPalette(p, hex) {
  let m = BY_HEX.get(p);
  if (!m) {
    m = new Map();
    for (const c of p.swatches) if (!m.has(c.hex)) m.set(c.hex, c);
    BY_HEX.set(p, m);
  }
  return m.get(hex) || null;
}

/**
 * The swatch with this hex: the active palette first, then the others in order.
 * @param {NormPalette[]} all
 * @param {NormPalette} active
 * @param {string} hex
 * @returns {NormSwatch | null}
 */
export function swatchByHex(all, active, hex) {
  const act = inPalette(active, hex);
  if (act) return act;
  for (const p of all) {
    const c = inPalette(p, hex);
    if (c) return c;
  }
  return null;
}

/**
 * The swatch with this id: in the named palette, else the active one, else any.
 * @param {NormPalette[]} all
 * @param {NormPalette} active
 * @param {string | null | undefined} id
 * @param {string | null} [paletteId]
 * @returns {NormSwatch | null}
 */
export function swatchById(all, active, id, paletteId) {
  if (id == null) return null;
  if (paletteId != null) {
    const p = all.find((x) => x.id === paletteId);
    const c = p && p.swatches.find((x) => x.id === id);
    if (c) return c;
  }
  const act = active.swatches.find((x) => x.id === id);
  if (act) return act;
  for (const p of all) {
    const c = p.swatches.find((x) => x.id === id);
    if (c) return c;
  }
  return null;
}

/** Normalised palettes for a source, re-normalised only when the source changes or after `reset`. */
export class PaletteCache {
  /** @type {object[] | null} */
  #src = null;
  /** @type {NormPalette[]} */
  #norm = [];

  /**
   * @param {object[]} src
   * @returns {NormPalette[]}
   */
  of(src) {
    if (this.#src !== src) {
      this.#src = src;
      this.#norm = normalizePalettes(/** @type {any} */ (src));
    }
    return this.#norm;
  }

  reset() {
    this.#src = null;
  }
}
