// The selection: the colour being chosen, its swatch identity, and its value in every colour model.
import { hexToHsv, hexToLab, hexToCmyk, hexToOkhsl } from "../color.js";

/** @typedef {{ h: number, s: number, v: number }} Hsv */
/**
 * @typedef {object} SelectOpts values the selection came from, kept instead of being re-derived
 * @property {string | null} [id]
 * @property {string | null} [paletteId]
 * @property {Hsv} [hsv]
 * @property {number[]} [lab]
 * @property {number[]} [cmyk]
 * @property {number[]} [okhsl]
 */
/**
 * @typedef {object} ViewState everything the views read; the element owns one
 * @property {string} sel
 * @property {string | null} selId
 * @property {string | null} selPal
 * @property {Hsv} hsv
 * @property {"sw" | "all" | "mixer"} mode
 * @property {string | null} pal the palette tab the person chose
 * @property {string} model
 * @property {number[]} lab
 * @property {number[] | null} labRaw
 * @property {import("./color-models.js").Anchor | null} labAnchor
 * @property {number[]} cmyk
 * @property {number[]} okhsl
 * @property {string} query
 * @property {string} sortKey
 * @property {1 | -1} sortDir
 * @property {boolean} fH
 * @property {boolean} fS
 * @property {boolean} fL
 * @property {number} tol
 * @property {import("./palette-model.js").NormSwatch | null} hover
 */

/**
 * @param {string} cur the starting colour
 * @returns {ViewState}
 */
export function initialState(cur) {
  return {
    sel: cur,
    selId: null,
    selPal: null,
    hsv: hexToHsv(cur),
    mode: "sw",
    pal: null,
    model: "rgb",
    lab: hexToLab(cur),
    labRaw: null,
    labAnchor: null,
    cmyk: hexToCmyk(cur),
    okhsl: hexToOkhsl(cur),
    query: "",
    sortKey: "default",
    sortDir: 1,
    fH: false,
    fS: false,
    fL: false,
    tol: 15,
    hover: null,
  };
}

/**
 * Move the selection to `hex`, keeping the model values it came from.
 * @param {ViewState} s
 * @param {string} hex
 * @param {SelectOpts} opts
 */
export function applySelection(s, hex, opts) {
  const prevH = s.hsv ? s.hsv.h : 0;
  s.sel = hex;
  s.selId = opts.id ?? null;
  s.selPal = opts.paletteId ?? null;
  s.hsv = opts.hsv || hexToHsv(hex);
  if (!opts.hsv && s.hsv.s === 0) s.hsv.h = prevH; // greys keep the hue the person was on
  s.lab = opts.lab || hexToLab(hex);
  s.labRaw = opts.lab || null;
  // Lab sliders show rounded values; returning to them must give back the colour they came from.
  if (!opts.lab) s.labAnchor = { hex, id: s.selId, paletteId: s.selPal };
  s.cmyk = opts.cmyk || hexToCmyk(hex);
  s.okhsl = opts.okhsl || hexToOkhsl(hex, s.okhsl ? s.okhsl[0] : 0);
}

/**
 * What a selection change sends. With confirm on: a preview. With confirm off: a discrete pick
 * previews and commits at once; a drag previews and commits on release.
 * @param {boolean} confirm
 * @param {boolean} drag
 * @returns {{ commit: boolean, pending: boolean }} commit now, or mark a commit pending for the release
 */
export function selectionOutcome(confirm, drag) {
  if (confirm) return { commit: false, pending: false };
  return drag ? { commit: false, pending: true } : { commit: true, pending: false };
}
