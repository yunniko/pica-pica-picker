// Colour names for colours that are not swatches: the nearest XKCD survey name, or the nearest swatch.
import { hexToOklab, oklabDistance2 } from "../color.js";

/** @typedef {{ L: number, a: number, b: number }} Oklab */

// The XKCD table (about 17 kB) loads on demand (D013): `loadXkcd()` imports it once, and until it has
// arrived `nearestXkcd` answers "". Importing `pica-pica-picker/xkcd` installs it at once.
/** @type {{ name: string, lab: Oklab }[] | null} */
let XKCD = null;
/** @type {Promise<void> | null} */
let loading = null;

/**
 * Install the table from its "name:rrggbb|…" text. Later calls are ignored.
 * @param {string} raw
 */
export function installXkcd(raw) {
  XKCD ??= raw.split("|").map((e) => {
    const [name, h] = e.split(":");
    return { name: name.charAt(0).toUpperCase() + name.slice(1), lab: hexToOklab("#" + h) };
  });
}

/**
 * Start loading the table if nobody has; resolves once it is installed (or failed to load, which leaves
 * nearest names empty rather than breaking the picker).
 * @returns {Promise<void>}
 */
export function loadXkcd() {
  if (XKCD) return Promise.resolve();
  return (loading ??= import("../xkcd.js").then(
    (m) => installXkcd(m.XKCD_RAW),
    (err) => console.warn("pica-pica-picker: the XKCD colour names failed to load", err)
  ));
}

/** Whether the table is installed. */
export const xkcdLoaded = () => XKCD != null;

/**
 * Nearest XKCD colour-survey name (OKLab distance), or "" while the table has not loaded.
 * @param {string} hex normalised "#RRGGBB"
 * @returns {string}
 */
export function nearestXkcd(hex) {
  const a = hexToOklab(hex);
  let best = "",
    bd = Infinity;
  for (const c of XKCD ?? []) {
    const d = oklabDistance2(a, c.lab);
    if (d < bd) {
      bd = d;
      best = c.name;
    }
  }
  return best;
}

/** @type {WeakMap<object, Oklab>} */
const LAB = new WeakMap();
/**
 * A swatch's OKLab, from the OKLCH its palette normalisation already computed (cached per swatch).
 * @param {{ hex: string, L?: number, C?: number, h?: number }} c
 * @returns {Oklab}
 */
function labOf(c) {
  let lab = LAB.get(c);
  if (!lab) {
    if (c.L == null || c.C == null || c.h == null) lab = hexToOklab(c.hex);
    else {
      const r = (c.h * Math.PI) / 180;
      lab = { L: c.L, a: c.C * Math.cos(r), b: c.C * Math.sin(r) };
    }
    LAB.set(c, lab);
  }
  return lab;
}

/**
 * Nearest swatch name across palettes; with more than one palette the palette name is appended.
 * @param {string} hex normalised "#RRGGBB"
 * @param {{ name: string, swatches: { name: string, hex: string, L?: number, C?: number, h?: number }[] }[]} palettes
 * @returns {string}
 */
export function nearestSwatchName(hex, palettes) {
  const a = hexToOklab(hex),
    many = palettes.length > 1;
  let best = "",
    bd = Infinity;
  for (const p of palettes)
    for (const c of p.swatches) {
      const d = oklabDistance2(a, labOf(c));
      if (d < bd) {
        bd = d;
        best = c.name + (many ? " · " + p.name : "");
      }
    }
  return best;
}
