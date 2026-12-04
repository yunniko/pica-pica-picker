import {
  normalizeHex,
  hexToRgb,
  rgbToHex,
  hexToHsv,
  hsvToHex,
  hexToOklab,
  hexToOklch,
  oklabDistance2,
  compareColors,
  hexToLab,
  labToRgb,
  isInGamut,
  hexToCmyk,
  cmykToRgb,
  hexToOkhsl,
  okhslToRgb,
} from "./color.js";
import { DEFAULT_PALETTES } from "./palettes.js";
import { XKCD_RAW } from "./xkcd.js";
import { icon } from "./icons.js";

/* ------------------------------------------------------------------ */
/* Options                                                             */
/* ------------------------------------------------------------------ */

const MODELS = ["lab", "rgb", "cmyk", "okhsl"];
const BUILTIN_SORTS = ["default", "name", "hue", "sat", "light"];
const FILTERS = ["hue", "sat", "light"];

// name → [attribute, type, default]. Types: bool, str, num, list, json (property-only values are accepted for every option).
const OPTIONS = {
  selectedId: ["selected-id", "str", null],
  palette: ["palette", "str", null],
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

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fmt = (str, ...a) => String(str).replace(/\{(\d)\}/g, (_, i) => a[i] ?? "");
const hueDist = (a, b) => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const stripZeros = (s) => s.replace(/^0+(?=.)/, "");

let XKCD = null;
function xkcdList() {
  if (!XKCD) {
    XKCD = XKCD_RAW.split("|").map((e) => {
      const [name, h] = e.split(":");
      return { name: name.charAt(0).toUpperCase() + name.slice(1), lab: hexToOklab("#" + h) };
    });
  }
  return XKCD;
}

// palette normalisation (cached per palette object)
const NORM = new WeakMap();
// Connected pickers, so a late-loaded Mixer reaches pickers inside other shadow roots too.
const LIVE = new Set();
function warn(msg) {
  if (typeof console !== "undefined") console.warn("<pica-pica-picker> " + msg);
}
function normPalette(p, pi) {
  if (NORM.has(p)) return NORM.get(p);
  const id = p.id != null ? String(p.id) : "palette-" + pi;
  let src = p.swatches || p.colors || [];
  if (!Array.isArray(src)) {
    warn(`palette "${id}": swatches must be an array; ignored`);
    src = [];
  }
  const swatches = [];
  src.forEach((c, index) => {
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
      _search: (String(c.name ?? "") + "\u0001" + String(c.code ?? "")).toLowerCase(),
      _code: String(c.code ?? "")
        .trim()
        .toLowerCase(),
    });
  });
  const n = { id, name: p.name != null ? String(p.name) : id, swatches, raw: p };
  NORM.set(p, n);
  return n;
}

/* ------------------------------------------------------------------ */
/* Styles                                                              */
/* ------------------------------------------------------------------ */

const STYLE = `
:host{--ppp-bg:#26272D;--ppp-bg-sunken:#1B1C20;--ppp-border:#3A3B42;--ppp-button:#2F3037;--ppp-text:#E6E6EA;--ppp-muted:#9A9AA5;--ppp-accent:#4C8DFF;--ppp-on-accent:#FFFFFF;--ppp-warn:#F5A524;--ppp-focus:var(--ppp-accent);
  --ppp-control-size:22px;--ppp-cell-size:20px;--ppp-touch-size:44px;--ppp-grid-height:110px;
  --ctrl:var(--ppp-control-size);--cell:var(--ppp-cell-size);--fs:11px;--ico:14px;--ico-s:10px;--sv-h:112px;--hue-h:12px;--grid-h:var(--ppp-grid-height);--chip-w:48px;--chip-h:24px;
  display:block;box-sizing:border-box;background:var(--ppp-bg);color:var(--ppp-text);font:400 var(--fs)/1.3 Inter,system-ui,sans-serif;padding:8px;user-select:none;-webkit-user-select:none}
:host([touch]:not([touch="false"])){--ctrl:var(--ppp-touch-size);--cell:var(--ppp-touch-size);--fs:13px;--ico:18px;--ico-s:14px;--sv-h:150px;--hue-h:var(--ppp-touch-size);--grid-h:calc(var(--ppp-touch-size) * 4 + 14px);--chip-w:72px;--chip-h:36px}
:host([hidden]){display:none}
*{box-sizing:border-box}
[hidden]{display:none !important}
.invisible{visibility:hidden}
.root{display:flex;flex-direction:column;gap:6px}
.sec{display:flex;flex-direction:column;gap:6px}
.mono{font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,monospace}
.muted{color:var(--ppp-muted)}
.ic{width:var(--ico);height:var(--ico);flex:none;display:block}
.ic.s{width:var(--ico-s);height:var(--ico-s)}
.row{display:flex;align-items:center;gap:2px;min-width:0;min-height:var(--ctrl)}
.lead{display:flex;color:var(--ppp-muted);width:calc(var(--ico) + 6px);flex:none}
button{font:600 var(--fs) Inter,system-ui,sans-serif;height:var(--ctrl);min-width:var(--ctrl);padding:0 5px;border-radius:2px;display:inline-flex;align-items:center;justify-content:center;gap:3px;white-space:nowrap;cursor:pointer;border:1px solid var(--ppp-border);background:var(--ppp-button);color:#C9C9D1}
button[aria-pressed="true"].seg{border-color:var(--ppp-accent);background:var(--ppp-accent);color:var(--ppp-on-accent)}
:focus-visible{outline:2px solid var(--ppp-focus);outline-offset:1px}
input{font:400 var(--fs) 'JetBrains Mono',ui-monospace,monospace;height:var(--ctrl);border:1px solid var(--ppp-border);border-radius:2px;background:var(--ppp-bg-sunken);color:var(--ppp-text);padding:0 6px;min-width:0}
.heading{color:var(--ppp-muted);font-weight:600;padding:2px 2px 0}
.tabs{display:flex;align-items:center;gap:2px;min-height:var(--ctrl)}
.tab{border:0;background:transparent;color:var(--ppp-muted);padding:0 8px}
.tab[aria-selected="true"]{background:var(--ppp-border);color:#fff}
.tab.icon{padding:0 6px}
.divider{width:1px;align-self:stretch;margin:3px 2px;background:var(--ppp-border)}
.strip{display:flex;gap:2px;flex:1;min-width:0;overflow-x:auto;scrollbar-width:thin;scrollbar-color:var(--ppp-border) transparent}
.strip .tab{flex:none}
.spacer{flex:1}
.sv{position:relative;height:var(--sv-h);border-radius:2px;cursor:crosshair;touch-action:none}
.svk{position:absolute;width:12px;height:12px;margin:-6px 0 0 -6px;border:2px solid #fff;box-shadow:0 0 0 1px #000;pointer-events:none}
.track{position:relative;height:var(--ctrl)}
.track.hue{height:var(--hue-h)}
.bar{position:absolute;left:0;right:0;top:50%;height:min(12px,calc(var(--ctrl) * .45));transform:translateY(-50%);border-radius:2px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)}
.hue .bar{height:min(14px,100%);background:linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)}
.knob{position:absolute;top:50%;height:min(20px,calc(var(--ctrl) * .8));width:6px;margin-left:-3px;transform:translateY(-50%);border:2px solid #fff;box-shadow:0 0 0 1px #000;pointer-events:none}
.track input[type=range]{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer;padding:0;border:0}
.track:focus-within .knob{box-shadow:0 0 0 1px #000,0 0 0 3px var(--ppp-focus)}
.hexrow{display:flex;align-items:center;gap:8px;min-height:var(--ctrl)}
.hex{width:76px}
.cname{margin-left:auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.models{border-top:1px solid var(--ppp-border);padding-top:6px}
.gamut{margin-left:auto;color:var(--ppp-warn);font-size:calc(var(--fs) - 1px)}
.slider{display:flex;align-items:center;gap:6px}
.slider .lbl{width:12px;color:var(--ppp-muted);font-weight:600}
.slider .track{flex:1}
.slider .num{width:48px;padding:0 4px;text-align:right}
.search{position:relative}
.search .ic{position:absolute;left:6px;top:50%;transform:translateY(-50%);color:var(--ppp-muted)}
.search input{width:100%;padding-left:calc(var(--ico) + 12px);font-family:Inter,system-ui,sans-serif}
.count{margin-left:auto;color:var(--ppp-muted);min-width:5ch;text-align:right}
.clear{margin-left:4px}
.tol{flex:1;min-width:0;margin:0 6px;height:var(--ctrl);accent-color:var(--ppp-accent);padding:0;border:0;background:none}
.tolv{width:3ch;text-align:right}
.dimc{opacity:.4}
.grid{position:relative;height:var(--grid-h);overflow-y:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(var(--cell),1fr));grid-auto-rows:var(--cell);gap:2px;align-content:start;padding:2px;background:var(--ppp-bg-sunken);border-radius:2px;outline-offset:-2px}
.cell{position:relative;height:var(--cell);min-width:0;padding:0;border:0;border-radius:0;box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)}
.cell.sel{outline:2px solid #fff;outline-offset:-2px;box-shadow:inset 0 0 0 3px #000;z-index:1}
.cell:focus-visible{outline:2px solid var(--ppp-focus);outline-offset:0;z-index:2}
.cell.fade{opacity:.18}
.cell .use{position:absolute;top:2px;right:2px;width:5px;height:5px;display:none}
.cell.inuse .use{display:block}
.cell .tick{position:absolute;left:1px;bottom:1px;width:max(9px,calc(var(--cell) * .45));height:max(9px,calc(var(--cell) * .45));display:none}
.cell.chosen .tick{display:block}
.empty{grid-column:1/-1;padding:12px 0;text-align:center;color:var(--ppp-muted)}
.info{display:flex;align-items:center;gap:8px;height:var(--ctrl)}
.isw{width:var(--ctrl);height:var(--ctrl);flex:none;box-shadow:inset 0 0 0 1px rgba(255,255,255,.15)}
.iname{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0}
.iuse{padding:0}
.iuse[aria-pressed="true"]{border-color:var(--ppp-accent);background:transparent;color:var(--ppp-accent)}
footer{display:flex;align-items:center;gap:8px;border-top:1px solid var(--ppp-border);padding-top:8px;min-height:calc(var(--ctrl) + 9px)}
.chip{width:var(--chip-w);height:var(--chip-h);flex:none;display:block}
.deltas{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1;height:calc(2 * 1.3em + 2px);justify-content:center}
.deltas span{display:flex;align-items:center;gap:4px;white-space:nowrap;overflow:hidden}
.deltas .ic{color:var(--ppp-muted)}
.ok{border:0;background:var(--ppp-accent);color:var(--ppp-on-accent);padding:0 10px 0 6px}
`;

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

/**
 * <pica-pica-picker> — compact color picker for pixel-art tools.
 * See README.md for the full contract.
 */
// On a server (SSR) there is no HTMLElement; the class is then inert and nothing is registered.
const Base = typeof HTMLElement === "undefined" ? class {} : HTMLElement;
// Public properties a framework may set on the element before this module upgrades it.
const UPGRADE_PROPS = ["palettes", "inUse", "chosen", "strings", "similarTest", ...Object.keys(OPTIONS), "current"];

export class PicaPicaPicker extends Base {
  static get observedAttributes() {
    return ["current", ...Object.values(OPTIONS).map((o) => o[0])];
  }

  /** Optional add-on: `import 'pica-pica-picker/mixer'` registers the Mixer tab. */
  static registerMixer(mixer) {
    PicaPicaPicker._mixer = mixer;
    LIVE.forEach((el) => el._render());
  }

  constructor() {
    super();
    // Values set before upgrade are own data properties that would shadow the accessors: take them out
    // now and apply them through the accessors on first connect.
    this._preUpgrade = [];
    for (const k of UPGRADE_PROPS) {
      if (Object.prototype.hasOwnProperty.call(this, k)) {
        this._preUpgrade.push([k, this[k]]);
        delete this[k];
      }
    }
    this.attachShadow({ mode: "open" });
    this._opt = {};
    this._palettes = null;
    this._inUse = new Set();
    this._chosen = new Set();
    this._strings = { ...DEFAULT_STRINGS };
    this._current = "#E34234";
    this._currentId = null;
    this._currentPal = null;
    const cur = this._current;
    this._s = {
      sel: cur,
      selId: null,
      selPal: null,
      hsv: hexToHsv(cur),
      mode: "sw",
      pal: null,
      model: "rgb",
      lab: hexToLab(cur),
      labRaw: null,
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
    this._built = null;
    this._dragging = false;
    this._pendingCommit = false;
    this.shadowRoot.addEventListener("click", (e) => this._onClick(e));
    this.shadowRoot.addEventListener("keydown", (e) => this._onKey(e));
    // define a property per option
    for (const name of Object.keys(OPTIONS)) {
      if (Object.prototype.hasOwnProperty.call(PicaPicaPicker.prototype, name)) continue;
      Object.defineProperty(this, name, { configurable: true, get: () => this._get(name), set: (v) => this._setOpt(name, v) });
    }
  }

  /* ---------------- public API ---------------- */

  /** Applied color "#RRGGBB". Setting it resets the selection to it (free color: id = null). */
  get current() {
    return this._current;
  }
  set current(v) {
    const h = normalizeHex(v);
    if (!h) return;
    // Writing back the committed colour keeps its swatch; another colour takes the matching swatch, if any.
    if (h !== this._current) {
      const sw = this._swatchByHex(h);
      this._current = h;
      this._currentId = sw ? sw.id : null;
      this._currentPal = sw ? sw.paletteId : null;
    }
    this._resolvedSelId = this._get("selectedId"); // the set colour replaces the swatch; don't snap back to it
    this._setSel(h, { id: this._currentId, paletteId: this._currentPal }, false);
    this._update();
    this._scrollToSelected();
  }

  /** Swatch id that is applied; the picker opens with that swatch selected. */
  get selectedId() {
    return this._get("selectedId");
  }
  set selectedId(v) {
    this._setOpt("selectedId", v == null ? null : String(v));
  }

  /** Selection not yet committed: { hex, id, paletteId }. */
  get selected() {
    return { hex: this._s.sel, id: this._s.selId, paletteId: this._s.selPal };
  }

  /** Palettes: [{ id, name, swatches|colors: [{ id?, name, hex, code? }] }]. */
  get palettes() {
    return this._palettes || DEFAULT_PALETTES;
  }
  set palettes(v) {
    const list = Array.isArray(v) ? v.filter((p) => p && typeof p === "object") : null;
    if (v != null && !Array.isArray(v)) warn("palettes must be an array; using the built-in palettes");
    else if (list && list.length !== v.length) warn("palettes: entries that are not objects were skipped");
    this._palettes = list && list.length ? list : null;
    // Re-normalise even when the same (mutated) array or palette objects are passed again.
    this._normSrc = null;
    (this._palettes || []).forEach((p) => NORM.delete(p));
    const s = this._s;
    s.hover = null;
    // Identities from the old palettes must not survive the swap: re-resolve them by hex.
    if (s.selId != null && !this._swatchById(s.selId, s.selPal)) {
      const o = this._idFor(s.sel);
      s.selId = o.id ?? null;
      s.selPal = o.paletteId ?? null;
    }
    if (this._currentId != null && !this._swatchById(this._currentId, this._currentPal)) {
      const o = this._idFor(this._current);
      this._currentId = o.id ?? null;
      this._currentPal = o.paletteId ?? null;
    }
    this._resolveSelectedId();
    this._render();
  }

  /** Swatch ids marked "in use" (corner mark). */
  get inUse() {
    return [...this._inUse];
  }
  set inUse(v) {
    this._inUse = new Set((Array.isArray(v) ? v : []).map(String));
    this._update();
  }

  /** Swatch ids marked "chosen" (tick mark). Moves nothing in the grid. */
  get chosen() {
    return [...this._chosen];
  }
  set chosen(v) {
    this._chosen = new Set((Array.isArray(v) ? v : []).map(String));
    this._update();
  }

  /** Replace any visible or ARIA text. Unset keys keep the English default. */
  get strings() {
    return { ...this._strings };
  }
  set strings(v) {
    this._strings = { ...DEFAULT_STRINGS, ...(v || {}) };
    this._render();
  }

  /** Confirm the selection: fires `commit` and makes it current. */
  commit() {
    const s = this._s;
    this._current = s.sel;
    this._currentId = s.selId;
    this._currentPal = s.selPal;
    this._resolvedSelId = this._get("selectedId");
    this._pendingCommit = false;
    this._update();
    this._emit("commit", this.selected);
  }

  /** Discard the selection: back to current, fires `cancel`. */
  cancel() {
    this._pendingCommit = false; // a drag still under way must not commit on release
    this._setSel(this._current, { id: this._currentId, paletteId: this._currentPal }, false);
    this._update();
    this._scrollToSelected();
    this._emit("cancel", { hex: this._current, id: this._currentId, paletteId: this._currentPal });
  }

  /** Name for any color: exact swatch name, else per name-source ("" for none). */
  colorName(hex) {
    hex = normalizeHex(hex);
    if (!hex) return "";
    const exact = this._swatchByHex(hex);
    if (exact) return exact.name;
    const src = this._get("nameSource");
    if (src === "none") return "";
    const a = hexToOklab(hex);
    let best = null,
      bd = Infinity;
    if (src === "palettes") {
      const all = this._allPalettes(),
        many = all.length > 1;
      all.forEach((p) =>
        p.swatches.forEach((c) => {
          const d = oklabDistance2(a, hexToOklab(c.hex));
          if (d < bd) {
            bd = d;
            best = c.name + (many ? " · " + p.name : "");
          }
        })
      );
    } else {
      xkcdList().forEach((c) => {
        const d = oklabDistance2(a, c.lab);
        if (d < bd) {
          bd = d;
          best = c.name;
        }
      });
    }
    return best ? fmt(this._t("approx"), best) : "";
  }

  /* ---------------- lifecycle ---------------- */

  connectedCallback() {
    LIVE.add(this);
    // Starting values apply once; moving the element in the DOM keeps what the person chose.
    if (!this._initDone) {
      this._initDone = true;
      const cur = normalizeHex(this.getAttribute("current"));
      if (cur) {
        // a starting colour that is a swatch selects that swatch
        const sw = this._swatchByHex(cur);
        this._current = cur;
        this._currentId = sw ? sw.id : null;
        this._currentPal = sw ? sw.paletteId : null;
        this._setSel(cur, { id: this._currentId, paletteId: this._currentPal }, false);
      }
      for (const [k, v] of this._preUpgrade) this[k] = v;
      this._preUpgrade = [];
      const s = this._s;
      s.pal = s.pal ?? this._get("defaultPalette");
      this._applyStartSort();
      this._applyStartSimilar();
      const dm = this._get("defaultModel");
      s.model = MODELS.includes(dm) ? dm : "rgb";
      this._resolveSelectedId();
    }
    this._applyAccent();
    this._render();
    requestAnimationFrame(() => this._scrollToSelected());
  }

  disconnectedCallback() {
    LIVE.delete(this);
    // Nothing queued may fire events from a detached picker.
    if (this._coRaf) {
      cancelAnimationFrame(this._coRaf);
      this._coRaf = 0;
    }
    this._co = {};
    this._dragging = false;
    this._pendingCommit = false;
  }

  attributeChangedCallback(name, oldV, newV) {
    if (oldV === newV) return;
    if (name === "current") {
      const h = normalizeHex(newV);
      if (h) this.current = h;
      return;
    }
    const opt = Object.keys(OPTIONS).find((k) => OPTIONS[k][0] === name);
    if (opt) this._optChanged(opt);
  }

  /* ---------------- option plumbing ---------------- */

  _get(name) {
    const [attr, type, def] = OPTIONS[name];
    if (Object.prototype.hasOwnProperty.call(this._opt, name)) return this._opt[name];
    if (!this.hasAttribute(attr)) return def;
    const raw = this.getAttribute(attr);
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
        } catch (e) {
          return def;
        }
      default:
        return raw;
    }
  }
  _setOpt(name, v) {
    if (OPTIONS[name][1] === "bool" && v != null) v = v !== false && v !== "false"; // same reading as the attribute
    if (name === "touch") {
      this.toggleAttribute("touch", !!v);
      return;
    } // reflected: CSS sizes key off the attribute
    if (v === undefined) delete this._opt[name];
    else this._opt[name] = v;
    this._optChanged(name);
  }
  _optChanged(name) {
    const s = this._s;
    if (name === "accent") return this._applyAccent();
    if (name === "defaultSort" || name === "sortOptions") this._applyStartSort();
    if (name === "defaultSimilar" || name === "defaultTolerance") this._applyStartSimilar();
    if (name === "defaultModel") {
      const m = this._get("defaultModel");
      if (MODELS.includes(m)) s.model = m;
    }
    if (name === "defaultPalette") {
      s.pal = this._get("defaultPalette");
      s.mode = "sw";
    }
    if (name === "selectedId") {
      this._resolveSelectedId();
    }
    if (name === "palette") s.mode = "sw";
    if (!this.isConnected) return;
    this._render();
    if (name === "selectedId" || name === "palette" || name === "defaultPalette") requestAnimationFrame(() => this._scrollToSelected());
  }
  _grey() {
    const g = Number(this._get("greyChroma"));
    return Number.isFinite(g) && g >= 0 ? g : 0.03;
  }
  _t(key) {
    return this._strings[key] ?? DEFAULT_STRINGS[key] ?? key;
  }
  _applyAccent() {
    const a = this._get("accent");
    a ? this.style.setProperty("--ppp-accent", a) : this.style.removeProperty("--ppp-accent");
  }
  _applyStartSort() {
    const raw = String(this._get("defaultSort") || "default");
    const dir = raw.startsWith("-") ? -1 : 1,
      key = raw.replace(/^-/, "");
    const ids = this._sorts().map((x) => x.id);
    this._s.sortKey = key === "none" ? "default" : BUILTIN_SORTS.includes(key) || ids.includes(key) ? key : "default";
    this._s.sortDir = dir;
  }
  _applyStartSimilar() {
    const raw = this._get("defaultSimilar"),
      on = new Set((Array.isArray(raw) ? raw : []).map((k) => ({ saturation: "sat", lightness: "light" })[k] || k));
    const s = this._s;
    s.fH = on.has("hue");
    s.fS = on.has("sat");
    s.fL = on.has("light");
    const tol = Number(this._get("defaultTolerance"));
    if (Number.isFinite(tol)) s.tol = Math.max(3, Math.min(40, Math.round(tol)));
  }
  // what the user chose, in the same form defaultSort / defaultSimilar / defaultTolerance accept
  get sort() {
    return (this._s.sortDir < 0 ? "-" : "") + this._s.sortKey;
  }
  get similar() {
    const s = this._s;
    return [s.fH && "hue", s.fS && "sat", s.fL && "light"].filter(Boolean);
  }
  get tolerance() {
    return this._s.tol;
  }
  _emitSort() {
    this._emit("sortchange", { sort: this.sort, key: this._s.sortKey, dir: this._s.sortDir });
  }
  _emitSimilar() {
    this._emit("similarchange", { similar: this.similar, tolerance: this._s.tol });
  }

  /* ---------------- model ---------------- */

  _emit(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }
  _q(sel) {
    return this.shadowRoot.querySelector(sel);
  }
  _focused(el) {
    return el && this.shadowRoot.activeElement === el;
  }

  _allPalettes() {
    const src = this.palettes;
    if (this._normSrc !== src) {
      this._normSrc = src;
      const seen = new Set();
      this._norm = src.map((p, i) => {
        const n = normPalette(p, i);
        if (!seen.has(n.id)) return seen.add(n.id), n;
        // Tabs and event paletteIds need unique ids: a repeat gets its position appended.
        const id = n.id + "-" + i;
        warn(`palettes: id "${n.id}" is used twice; the palette at index ${i} is "${id}"`);
        seen.add(id);
        return { ...n, id, swatches: n.swatches.map((c) => ({ ...c, paletteId: id })) };
      });
    }
    return this._norm;
  }
  _lock() {
    const o = this._get("only");
    if (!o) return null;
    if (MODELS.includes(o)) return { mode: "all", model: o, label: this._t("model_" + o) };
    if (o === "all") return { mode: "all", model: null, label: null };
    if ((o === "mixer" || o === "triangle") && PicaPicaPicker._mixer)
      return { mode: "mixer", label: PicaPicaPicker._mixer.label || "Mixer" };
    const p = this._allPalettes().find((x) => x.id === o);
    return p ? { mode: "sw", pal: p, label: p.name } : null;
  }
  _mode() {
    const lk = this._lock();
    if (lk) return lk.mode;
    if (this._s.mode === "mixer" && !PicaPicaPicker._mixer) return "sw";
    return this._s.mode;
  }
  _models() {
    const o = this._get("modelOptions");
    return (Array.isArray(o) ? o : MODELS).filter((m) => MODELS.includes(m));
  }
  _model() {
    const lk = this._lock();
    if (lk && lk.model) return lk.model;
    const mo = this._models();
    return mo.includes(this._s.model) ? this._s.model : mo[0] || null;
  }
  _activePalette() {
    const lk = this._lock();
    if (lk && lk.pal) return lk.pal;
    const ps = this._allPalettes();
    const id = this._get("palette") ?? this._s.pal;
    return ps.find((p) => p.id === id) || ps[0] || { id: "", name: "", swatches: [] };
  }
  _swatchByHex(hex) {
    const act = this._activePalette().swatches.find((c) => c.hex === hex);
    if (act) return act;
    for (const p of this._allPalettes()) {
      const c = p.swatches.find((x) => x.hex === hex);
      if (c) return c;
    }
    return null;
  }
  _swatchById(id, paletteId) {
    if (id == null) return null;
    const ps = this._allPalettes();
    if (paletteId != null) {
      const p = ps.find((x) => x.id === paletteId);
      const c = p && p.swatches.find((x) => x.id === id);
      if (c) return c;
    }
    const act = this._activePalette().swatches.find((x) => x.id === id);
    if (act) return act;
    for (const p of ps) {
      const c = p.swatches.find((x) => x.id === id);
      if (c) return c;
    }
    return null;
  }
  _resolveSelectedId() {
    const id = this._get("selectedId");
    if (id == null || id === this._resolvedSelId) return;
    const sw = this._swatchById(String(id));
    if (!sw) return;
    this._resolvedSelId = id;
    this._current = sw.hex;
    this._currentId = sw.id;
    this._currentPal = sw.paletteId;
    const s = this._s;
    if (sw.paletteId !== this._activePalette().id && this._get("palette") == null && !this._lock()) {
      s.pal = sw.paletteId;
      s.mode = "sw";
    }
    this._setSel(sw.hex, { id: sw.id, paletteId: sw.paletteId }, false);
  }

  /** Update the selection. opts: { id, paletteId, hsv, lab, cmyk, okhsl }. emit: false | 'preview' | 'commit' | 'auto' */
  _setSel(hex, opts = {}, emit = "auto", drag = false) {
    const s = this._s,
      prevH = s.hsv ? s.hsv.h : 0;
    s.sel = hex;
    s.selId = opts.id ?? null;
    s.selPal = opts.paletteId ?? null;
    s.hsv = opts.hsv || hexToHsv(hex);
    if (!opts.hsv && s.hsv.s === 0) s.hsv.h = prevH; // greys keep the hue the user was on
    s.lab = opts.lab || hexToLab(hex);
    s.labRaw = opts.lab || null;
    // Lab sliders show rounded values; returning to them must give back the colour they came from.
    if (!opts.lab) s.labAnchor = { hex, id: s.selId, paletteId: s.selPal };
    s.cmyk = opts.cmyk || hexToCmyk(hex);
    s.okhsl = opts.okhsl || hexToOkhsl(hex, s.okhsl ? s.okhsl[0] : 0);
    if (!emit) return;
    const detail = this.selected;
    if (this._get("confirm")) {
      this._emit("preview", detail);
      return;
    }
    // confirm off: discrete picks commit at once; drags preview while moving and commit on release
    if (drag) {
      this._pendingCommit = true;
      this._emit("preview", detail);
    } else {
      this._emit("preview", detail); // every selection change previews, as documented
      this.commit();
    }
  }
  _select(hex, opts, drag = false) {
    this._setSel(hex, opts, "auto", drag);
    this._update();
  }
  _endDrag() {
    if (this._pendingCommit) this.commit();
  }

  _toggleUse(sw) {
    if (!sw || this._get("inUseMode") !== "edit") return;
    const on = !this._inUse.has(sw.id);
    on ? this._inUse.add(sw.id) : this._inUse.delete(sw.id);
    this._update();
    this._emit("inusechange", { id: sw.id, paletteId: sw.paletteId, hex: sw.hex, inUse: on, all: [...this._inUse] });
  }

  /* ---------------- structure (rebuilt only when the layout changes) ---------------- */

  _sorts() {
    const raw = this._get("sortOptions");
    return (Array.isArray(raw) ? raw : BUILTIN_SORTS)
      .map((o) => {
        if (typeof o === "string") return BUILTIN_SORTS.includes(o) ? { id: o, builtin: true } : null;
        if (o && o.id && typeof o.compare === "function")
          return { id: String(o.id), label: o.label || o.id, icon: o.icon, compare: o.compare };
        return null;
      })
      .filter(Boolean);
  }
  _filters() {
    const o = this._get("filterOptions");
    return (Array.isArray(o) ? o : FILTERS).filter((f) => FILTERS.includes(f));
  }

  _render() {
    if (!this.isConnected) return;
    const T = (k) => esc(this._t(k));
    const lk = this._lock(),
      mode = this._mode(),
      model = this._model();
    const headingText = !this._get("showHeading") ? "" : (this._get("heading") ?? (lk && lk.label) ?? "");
    const pal = this._activePalette();
    const showTabs = !lk && this._get("showTabs");
    const mixer = PicaPicaPicker._mixer;
    const eyedrop = this._get("eyedropper")
      ? `<button data-act="eyedropper" class="eyedrop" aria-label="${T("eyedropper")}" title="${T("eyedropper")}">${icon("pipette")}</button>`
      : "";
    const top = showTabs
      ? `
      <div class="tabs" role="tablist" aria-label="${T("dialog")}">
        <button class="tab icon" role="tab" data-act="tab-all" aria-selected="${mode === "all"}" aria-label="${T("allColors")}" title="${T("allColors")}">${icon("sliders")}</button>
        ${mixer ? `<button class="tab icon" role="tab" data-act="tab-mixer" aria-selected="${mode === "mixer"}" aria-label="${esc(mixer.label || "Mixer")}" title="${esc(mixer.title || mixer.label || "Mixer")}">${icon("shapes")}</button>` : ""}
        <span class="divider" aria-hidden="true"></span>
        <div class="strip" aria-label="${T("palettes")}">
          ${this._allPalettes()
            .map(
              (p) =>
                `<button class="tab" role="tab" data-act="tab-pal" data-id="${esc(p.id)}" aria-selected="${mode === "sw" && p.id === pal.id}" title="${esc(fmt(this._t("paletteTitle"), p.name, p.swatches.length))}">${esc(p.name)}</button>`
            )
            .join("")}
        </div>
        ${eyedrop}
      </div>`
      : eyedrop
        ? `<div class="tabs"><span class="spacer"></span>${eyedrop}</div>`
        : "";

    const showHex = this._get("showHex"),
      showName = this._get("showName");
    const hexrow =
      showHex || showName
        ? `<div class="hexrow">${showHex ? `<input class="hex" spellcheck="false" aria-label="${T("hex")}">` : ""}${showName ? '<span class="cname"></span>' : ""}</div>`
        : "";
    let body = "";
    if (mode === "all") {
      const models = this._models(),
        showModelTabs = !(lk && lk.model) && models.length > 1;
      const labels = model ? this._t("ch_" + model).split("|") : [];
      const short = { rgb: ["R", "G", "B"], lab: ["L", "a", "b"], cmyk: ["C", "M", "Y", "K"], okhsl: ["H", "S", "L"] }[model] || [];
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
      const sorts = this._sorts(),
        filters = this._filters(),
        showSearch = this._get("showSearch");
      const bands = this._get("similarBands");
      const sortIcon = { default: "list", name: "alpha", hue: "hue", sat: "sat", light: "sun" };
      const fIcon = { hue: "hue", sat: "sat", light: "sun" },
        fWord = { hue: "sort_hue", sat: "sort_sat", light: "sort_light" };
      const inUseEdit = this._get("inUseMode") === "edit";
      body = `
        <section class="sec">
          ${showSearch ? `<div class="search">${icon("search")}<input type="search" class="q" placeholder="${T("search")}" aria-label="${T("search")}"></div>` : ""}
          ${
            sorts.length || filters.length || showSearch
              ? `<div class="row">
            ${sorts.length ? `<span class="lead" title="${T("sort")}">${icon("sort")}</span>` : ""}
            ${sorts
              .map((so) => {
                const word = so.builtin ? this._t("sort_" + so.id) : so.label;
                return `<button class="seg" data-act="sort" data-key="${esc(so.id)}" data-icon="${so.builtin ? sortIcon[so.id] : ""}" data-label="${so.builtin ? "" : esc(so.label)}" aria-label="${esc(fmt(this._t("sortBy"), word))}" title="${esc(fmt(this._t("sortBy"), word))}"></button>`;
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
            ${filters.map((f) => `<button class="seg" data-act="sim" data-key="${f}" aria-label="${esc(fmt(this._t("similarBy"), this._t(fWord[f])))}" title="${esc(fmt(this._t("similarBy"), this._t(fWord[f])))}">${icon(fIcon[f])}</button>`).join("")}
            ${bands ? "" : `<input type="range" class="tol" min="3" max="40" aria-label="${T("tolerance")}" title="${T("tolerance")}"><span class="tolv mono muted"></span>`}
          </div>`
              : ""
          }
          <div class="grid" role="listbox" aria-label="${T("swatches")}"></div>
          <div class="info"><span class="isw"></span><span class="iname"${showName ? "" : " hidden"}></span>
            ${inUseEdit ? `<button class="iuse" data-act="use">${icon("bookmark")}</button>` : ""}</div>
        </section>`;
    }

    const showCompare = this._get("showCompare"),
      confirm = this._get("confirm");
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

    this.shadowRoot.innerHTML = `<style>${STYLE}</style>
      <div class="root" role="group" aria-label="${T("dialog")}">
        ${headingText ? `<div class="heading">${esc(headingText)}</div>` : ""}
        ${top}${body}${footer}
      </div>`;
    this._built = { mode, model };
    this._grid = null;
    this._wire();
    if (mode === "mixer" && PicaPicaPicker._mixer) this._mixerInst = PicaPicaPicker._mixer.mount(this, this._q(".mixer-host"));
    else this._mixerInst = null;
    this._update();
  }

  _wire() {
    const root = this.shadowRoot;
    const strip = this._q(".strip");
    if (strip)
      strip.addEventListener(
        "wheel",
        (e) => {
          if (strip.scrollWidth > strip.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
            strip.scrollLeft += e.deltaY;
            e.preventDefault();
          }
        },
        { passive: false }
      );

    const sv = this._q(".sv");
    if (sv) {
      const at = (e) => {
        const r = sv.getBoundingClientRect();
        const hsv = {
          h: this._s.hsv.h,
          s: clamp((e.clientX - r.left) / r.width, 0, 1),
          v: 1 - clamp((e.clientY - r.top) / r.height, 0, 1),
        };
        this._select(hsvToHex(hsv), { hsv }, true);
      };
      let last = null;
      sv.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        sv.focus();
        try {
          sv.setPointerCapture(e.pointerId);
        } catch (err) {
          /* ignore */
        }
        this._dragging = true;
        at(e);
      });
      sv.addEventListener("pointermove", (e) => {
        if (!this._dragging) return;
        last = e;
        // through the picker's frame queue, which disconnectedCallback clears
        this._frame("sv", () => {
          if (last && this._dragging) at(last);
        });
      });
      const end = () => {
        if (!this._dragging) return;
        this._flush(); // the last move counts before the release commits
        this._dragging = false;
        this._endDrag();
      };
      sv.addEventListener("pointerup", end);
      sv.addEventListener("pointercancel", end);
      sv.addEventListener("lostpointercapture", end);
      sv.addEventListener("keyup", () => this._endDrag());

      const hue = this._q(".huein");
      hue.addEventListener("input", () =>
        this._frame("hue", () => {
          const hsv = { ...this._s.hsv, h: Number(hue.value) };
          this._select(hsvToHex(hsv), { hsv }, true);
        })
      );
      hue.addEventListener("change", () => {
        this._flush();
        this._endDrag();
      });
      root.querySelectorAll(".sr").forEach((el) => {
        el.addEventListener("input", () => this._frame("sr" + el.dataset.i, () => this._onSlider(Number(el.dataset.i), el.value, true)));
        el.addEventListener("change", () => {
          this._flush();
          this._endDrag();
        });
      });
      root.querySelectorAll(".num").forEach((el) => {
        el.addEventListener("change", () => this._onSlider(Number(el.dataset.i), el.value, false));
        el.addEventListener("blur", () => this._update());
      });
    }
    const hex = this._q(".hex");
    if (hex) {
      hex.addEventListener("input", () => {
        const h = normalizeHex(hex.value);
        if (h && hex.value.replace("#", "").trim().length === 6) this._select(h, this._idFor(h));
      });
      hex.addEventListener("change", () => {
        const h = normalizeHex(hex.value);
        if (h && h !== this._s.sel) this._select(h, this._idFor(h));
      });
      hex.addEventListener("blur", () => this._update());
    }

    const q = this._q(".q");
    if (q)
      q.addEventListener("input", () => {
        this._s.query = q.value;
        this._update();
      });
    const tol = this._q(".tol");
    if (tol) {
      tol.addEventListener("input", () =>
        this._frame("tol", () => {
          this._s.tol = Number(tol.value);
          this._update();
        })
      );
      tol.addEventListener("change", () => {
        this._s.tol = Number(tol.value);
        this._emitSimilar();
      }); // once, on release
    }
    const grid = this._q(".grid");
    if (grid) {
      grid.addEventListener("mouseover", (e) => {
        const c = e.target.closest(".cell");
        if (c && this._s.hover !== c._sw) {
          this._s.hover = c._sw;
          this._updateInfo();
        }
      });
      grid.addEventListener("mouseleave", () => {
        this._s.hover = null;
        this._updateInfo();
      });
      grid.addEventListener("contextmenu", (e) => {
        const c = e.target.closest(".cell");
        if (c) {
          e.preventDefault();
          this._toggleUse(c._sw);
        }
      });
    }
  }

  // Slider input arrives for every mouse move (even more once the cursor leaves the window):
  // apply only the latest value per frame, and flush before a release commits.
  _frame(key, fn) {
    this._co = this._co || {};
    this._co[key] = fn;
    if (!this._coRaf) this._coRaf = requestAnimationFrame(() => this._flush());
  }
  _flush() {
    if (this._coRaf) {
      cancelAnimationFrame(this._coRaf);
      this._coRaf = 0;
    }
    const q = this._co || {};
    this._co = {};
    Object.values(q).forEach((f) => f());
  }

  // a typed or picked hex that equals a swatch keeps that swatch's identity
  _idFor(hex) {
    const sw = this._swatchByHex(hex);
    return sw ? { id: sw.id, paletteId: sw.paletteId } : {};
  }

  _onClick(e) {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const s = this._s;
    switch (b.dataset.act) {
      case "tab-all":
        s.mode = "all";
        this._render();
        break;
      case "tab-mixer":
        s.mode = "mixer";
        this._render();
        break;
      case "tab-pal": {
        const id = b.dataset.id;
        s.mode = "sw";
        s.pal = id;
        s.hover = null;
        this._emit("palettechange", { id });
        this._render();
        requestAnimationFrame(() => this._scrollToSelected());
        break;
      }
      case "model":
        s.model = b.dataset.model;
        this._render();
        break;
      case "sort": {
        const k = b.dataset.key;
        if (s.sortKey === k) s.sortDir = -s.sortDir;
        else {
          s.sortKey = k;
          s.sortDir = 1;
        }
        this._update();
        this._emitSort();
        break;
      }
      case "sim": {
        const k = { hue: "fH", sat: "fS", light: "fL" }[b.dataset.key];
        s[k] = !s[k];
        this._update();
        this._emitSimilar();
        break;
      }
      case "clear": {
        const had = s.fH || s.fS || s.fL;
        s.query = "";
        s.fH = s.fS = s.fL = false;
        this._update();
        if (had) this._emitSimilar();
        break;
      }
      case "use":
        this._toggleUse(s.hover || this._swatchById(s.selId, s.selPal));
        break;
      case "cell":
        this._pickCell(b);
        break;
      case "eyedropper":
        this._emit("eyedropper", {});
        break;
      case "cancel":
        this.cancel();
        break;
      case "ok":
        this.commit();
        break;
    }
  }
  _pickCell(cell) {
    const sw = cell._sw;
    this._rovingTo(cell);
    this._select(sw.hex, { id: sw.id, paletteId: sw.paletteId });
  }

  _onKey(e) {
    if (e.key === "Escape") {
      const t = e.target;
      if (t && t.tagName === "INPUT" && t.type === "search" && t.value) {
        e.preventDefault();
        t.value = "";
        t.dispatchEvent(new Event("input", { bubbles: true }));
        return;
      }
      if (this._get("confirm")) {
        e.preventDefault();
        this.cancel();
        return;
      }
    }
    const t = e.target;
    if (t.classList && t.classList.contains("sv")) return this._svKey(e);
    if (t.classList && t.classList.contains("cell")) return this._gridKey(e);
  }
  _svKey(e) {
    const step = e.shiftKey ? 0.1 : 0.01,
      s = this._s,
      hsv = { ...s.hsv };
    switch (e.key) {
      case "ArrowLeft":
        hsv.s = clamp(hsv.s - step, 0, 1);
        break;
      case "ArrowRight":
        hsv.s = clamp(hsv.s + step, 0, 1);
        break;
      case "ArrowUp":
        hsv.v = clamp(hsv.v + step, 0, 1);
        break;
      case "ArrowDown":
        hsv.v = clamp(hsv.v - step, 0, 1);
        break;
      case "Home":
        hsv.s = 0;
        break;
      case "End":
        hsv.s = 1;
        break;
      default:
        return;
    }
    e.preventDefault();
    this._select(hsvToHex(hsv), { hsv }, true);
  }

  _sliderSpec() {
    const s = this._s,
      model = this._model();
    if (model === "rgb") {
      const c = hexToRgb(s.sel);
      return {
        vals: c,
        ranges: [
          [0, 255],
          [0, 255],
          [0, 255],
        ],
        toRgb: (v) => v,
        samples: 2,
        apply: (v, d) => this._select(rgbToHex(v), this._idFor(rgbToHex(v)), d),
      };
    }
    if (model === "lab") {
      const c = s.labRaw || s.lab;
      return {
        vals: c,
        ranges: [
          [0, 100],
          [-128, 127],
          [-128, 127],
        ],
        toRgb: (v) => labToRgb(v[0], v[1], v[2]),
        samples: 9,
        apply: (v, d) => {
          const a = s.labAnchor;
          if (a && hexToLab(a.hex).every((x, i) => x === v[i])) return this._select(a.hex, { id: a.id, paletteId: a.paletteId }, d);
          const hx = rgbToHex(labToRgb(v[0], v[1], v[2]));
          this._select(hx, { ...this._idFor(hx), lab: v }, d);
        },
      };
    }
    if (model === "okhsl") {
      const c = s.okhsl;
      return {
        vals: c,
        ranges: [
          [0, 360],
          [0, 100],
          [0, 100],
        ],
        toRgb: (v) => okhslToRgb(v[0], v[1], v[2]),
        samples: 13,
        round: true,
        apply: (v, d) => {
          const hx = rgbToHex(okhslToRgb(v[0], v[1], v[2]));
          this._select(hx, { ...this._idFor(hx), okhsl: v }, d);
        },
      };
    }
    if (model === "cmyk") {
      const c = s.cmyk;
      return {
        vals: c,
        ranges: [
          [0, 100],
          [0, 100],
          [0, 100],
          [0, 100],
        ],
        toRgb: (v) => cmykToRgb(v[0], v[1], v[2], v[3]),
        samples: 2,
        apply: (v, d) => {
          const hx = rgbToHex(cmykToRgb(v[0], v[1], v[2], v[3]));
          this._select(hx, { ...this._idFor(hx), cmyk: v }, d);
        },
      };
    }
    return null;
  }
  _onSlider(i, raw, drag) {
    if (raw === "" || isNaN(Number(raw))) return;
    const sp = this._sliderSpec();
    if (!sp) return;
    const [lo, hi] = sp.ranges[i];
    const v = sp.vals.slice();
    v[i] = clamp(Math.round(Number(raw)), lo, hi);
    sp.apply(v, drag);
  }

  /* ---------------- values (cheap, runs on every change) ---------------- */

  _update() {
    if (!this.isConnected || !this._built) return;
    const s = this._s,
      sel = s.sel,
      cur = this._current,
      root = this.shadowRoot;
    // footer
    root.querySelectorAll(".c-sel").forEach((el) => el.setAttribute("fill", sel));
    root.querySelectorAll(".c-cur").forEach((el) => el.setAttribute("fill", cur));
    const dlEl = this._q(".dl");
    if (dlEl) {
      const cmp = compareColors(cur, sel),
        dl = cmp.lightness;
      dlEl.innerHTML =
        icon(dl >= 0 ? "sun" : "moon", "s") +
        esc(Math.abs(dl) < 0.5 ? this._t("sameLightness") : fmt(this._t(dl > 0 ? "lighter" : "darker"), Math.round(Math.abs(dl))));
      let ct, ci;
      if (cmp.currentIsGrey) {
        ct = cmp.nextIsGrey ? this._t("sameSaturation") : this._t("saturatedVsGrey");
        ci = cmp.nextIsGrey ? "sat" : "satFull";
      } else {
        const p = cmp.saturation,
          n = Math.abs(p) > 999 ? ">999" : Math.round(Math.abs(p));
        ct = Math.abs(p) < 0.5 ? this._t("sameSaturation") : fmt(this._t(p > 0 ? "moreSaturated" : "lessSaturated"), n);
        ci = Math.abs(p) < 0.5 ? "sat" : p > 0 ? "satFull" : "satEmpty";
      }
      this._q(".dc").innerHTML = icon(ci, "s") + esc(ct);
    }
    if (this._built.mode === "all") this._updateAll();
    else if (this._built.mode === "mixer") {
      if (this._mixerInst) this._mixerInst.update();
      this._updateHexRow();
    } else this._updateSwatches();
  }

  _updateHexRow() {
    const s = this._s,
      sel = s.sel;
    const hex = this._q(".hex");
    if (hex && !this._focused(hex)) hex.value = sel;
    const nm = this._q(".cname");
    if (nm) {
      const sw = s.selId != null ? this._swatchById(s.selId, s.selPal) : null;
      nm.textContent = sw ? sw.name : this.colorName(sel);
      nm.title = sw ? "" : this._get("nameSource") === "xkcd" ? "XKCD color survey" : "";
    }
  }

  _updateAll() {
    const s = this._s;
    const sv = this._q(".sv");
    sv.style.background = `linear-gradient(to top,#000,rgba(0,0,0,0)),linear-gradient(to right,#fff,hsl(${Math.round(s.hsv.h)},100%,50%))`;
    sv.setAttribute("aria-valuenow", String(Math.round(s.hsv.s * 100)));
    sv.setAttribute("aria-valuetext", fmt(this._t("svValue"), Math.round(s.hsv.s * 100), Math.round(s.hsv.v * 100)));
    const k = this._q(".svk");
    k.style.left = s.hsv.s * 100 + "%";
    k.style.top = (1 - s.hsv.v) * 100 + "%";
    this._q(".hue .knob").style.left = (s.hsv.h / 359) * 100 + "%";
    const hin = this._q(".huein");
    if (!this._focused(hin)) hin.value = Math.round(s.hsv.h);
    this._updateHexRow();

    const sp = this._sliderSpec();
    if (!sp) return;
    const g = this._q(".gamut");
    // Only Lab values the person set can leave sRGB; rounding a real colour's Lab must not raise the flag.
    if (g) g.classList.toggle("invisible", !(this._model() === "lab" && s.labRaw && !isInGamut(sp.toRgb(s.labRaw))));
    sp.vals.forEach((val, i) => {
      const [lo, hi] = sp.ranges[i];
      const wrap = this.shadowRoot.querySelector(`.slider[data-i="${i}"]`);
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
        if (!this._focused(el)) el.value = shown;
      }
    });
  }

  // matching for search + "similar"; returns Set of keys that match
  _matches(pal) {
    const s = this._s,
      ref = hexToOklch(s.sel),
      grey = this._grey();
    const showSearch = this._get("showSearch"),
      fo = this._filters();
    const q = showSearch ? s.query.trim().toLowerCase() : "";
    const qDigits = /^\d+$/.test(q) ? stripZeros(q) : null;
    const fH = s.fH && fo.includes("hue"),
      fS = s.fS && fo.includes("sat"),
      fL = s.fL && fo.includes("light");
    const bands = this._get("similarBands"),
      hsl = this._get("similarUnits") === "okhsl",
      test = this._get("similarTest");
    const t = s.tol;
    // oklab: L 0–1, chroma, hue in degrees. okhsl: lightness 0–1, saturation 0–1, hue in turns (0–1).
    const bL = bands && bands.lightness != null ? bands.lightness : t / 100;
    const bC = bands && bands.saturation != null ? bands.saturation : hsl ? t * 0.012 : t * 0.004;
    const bH = bands && bands.hue != null ? bands.hue : hsl ? t * 0.005 : t * 1.8;
    const rh = hexToOkhsl(s.sel);
    const refInfo = { hex: s.sel, L: ref.L, C: ref.C, h: ref.h, okhsl: { h: rh[0] / 360, s: rh[1] / 100, l: rh[2] / 100 } };
    const filter = {
      hue: fH,
      saturation: fS,
      lightness: fL,
      tolerance: t,
      bands: { lightness: bL, saturation: bC, hue: bH },
      units: hsl ? "okhsl" : "oklab",
    };
    const out = new Set();
    for (const c of pal.swatches) {
      if (q && !c._search.includes(q) && !(qDigits !== null && c._code && /^\d+$/.test(c._code) && stripZeros(c._code).startsWith(qDigits)))
        continue;
      if (fH || fS || fL) {
        if (typeof test === "function") {
          if (!test(refInfo, c, filter)) continue;
        } else if (hsl) {
          const r = refInfo.okhsl,
            o = c.okhsl,
            dh = Math.abs(o.h - r.h) % 1;
          if (fH) {
            if (ref.C < grey ? c.C >= grey : c.C < grey || Math.min(dh, 1 - dh) > bH) continue;
          }
          if (fS && Math.abs(o.s - r.s) > bC) continue;
          if (fL && Math.abs(o.l - r.l) > bL) continue;
        } else {
          if (fH) {
            if (ref.C < grey ? c.C >= grey : c.C < grey || hueDist(c.h, ref.h) > bH) continue;
          }
          if (fS && Math.abs(c.C - ref.C) > bC) continue;
          if (fL && Math.abs(c.L - ref.L) > bL) continue;
        }
      }
      out.add(c);
    }
    return { set: out, active: !!(q || fH || fS || fL), anyFilter: !!(fH || fS || fL), q };
  }
  _sorted(pal) {
    const s = this._s,
      key = s.sortKey + "|" + s.sortDir + "|" + this._grey();
    if (this._sortCache && this._sortCache.pal === pal && this._sortCache.key === key) return this._sortCache.list;
    const grey = this._grey();
    const custom = this._sorts().find((x) => x.id === s.sortKey && !x.builtin);
    const hueKey = (c) => (c.C < grey ? 400 + c.L : c.h);
    const list = pal.swatches.slice();
    if (custom) list.sort((a, b) => (custom.compare(a, b) || a.index - b.index) * s.sortDir);
    else if (s.sortKey !== "default" || s.sortDir === -1)
      list.sort((a, b) => {
        const d =
          s.sortKey === "default"
            ? a.index - b.index
            : s.sortKey === "name"
              ? a.name.localeCompare(b.name)
              : s.sortKey === "hue"
                ? hueKey(a) - hueKey(b)
                : s.sortKey === "sat"
                  ? a.C - b.C
                  : a.L - b.L;
        return (d || a.index - b.index) * s.sortDir;
      });
    this._sortCache = { pal, key, list };
    return list;
  }

  // the grid: cells are built once per palette and then only updated (order / hidden / marks / selection)
  _ensureGrid(pal) {
    const grid = this._q(".grid");
    if (this._grid && this._grid.pal === pal && this._grid.el === grid) return this._grid;
    const T = (k) => esc(this._t(k));
    const html =
      pal.swatches
        .map((c, i) => {
          const light = c.L > 0.65,
            mark = light ? "#000" : "#fff",
            edge = light ? "rgba(255,255,255,.6)" : "rgba(0,0,0,.6)";
          return `<button class="cell" role="option" tabindex="-1" data-act="cell" data-i="${i}" aria-selected="false" title="${esc(c.code ? c.code + " · " + c.name : c.name)}" style="background:${c.hex}"><span class="use" style="background:${mark};box-shadow:0 0 0 1px ${edge}"></span><svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6L9 17l-5-5" fill="none" stroke="${edge}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"></path><path d="M20 6L9 17l-5-5" fill="none" stroke="${mark}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"></path></svg></button>`;
        })
        .join("") + `<div class="empty" hidden>${T("noMatch")}</div>`;
    grid.innerHTML = html;
    const cells = [...grid.querySelectorAll(".cell")];
    const byKey = new Map();
    cells.forEach((el, i) => {
      el._sw = pal.swatches[i];
      el._st = {};
      byKey.set(pal.swatches[i], el);
    });
    this._grid = { pal, el: grid, cells, byKey, empty: grid.querySelector(".empty"), roving: null };
    return this._grid;
  }

  _updateSwatches() {
    const s = this._s,
      root = this.shadowRoot;
    const sorts = this._sorts();
    root.querySelectorAll('[data-act="sort"]').forEach((b) => {
      const on = b.dataset.key === s.sortKey;
      b.setAttribute("aria-pressed", on);
      const want = (b.dataset.icon ? icon(b.dataset.icon) : esc(b.dataset.label)) + (on ? icon(s.sortDir > 0 ? "up" : "down", "s") : "");
      if (b._html !== want) {
        b.innerHTML = want;
        b._html = want;
      }
    });
    const pressed = { hue: s.fH, sat: s.fS, light: s.fL };
    root.querySelectorAll('[data-act="sim"]').forEach((b) => b.setAttribute("aria-pressed", !!pressed[b.dataset.key]));
    const pal = this._activePalette();
    const m = this._matches(pal);
    const tol = this._q(".tol");
    if (tol) {
      tol.disabled = !m.anyFilter;
      tol.classList.toggle("dimc", !m.anyFilter);
      tol.value = s.tol;
      const tv = this._q(".tolv");
      tv.textContent = "±" + s.tol;
      tv.classList.toggle("dimc", !m.anyFilter);
    }
    const q = this._q(".q");
    if (q && !this._focused(q)) q.value = s.query;
    const clear = this._q(".clear");
    if (clear) clear.classList.toggle("invisible", !m.active);

    const G = this._ensureGrid(pal);
    const fade = this._get("similarMode") === "fade";
    let list = this._sorted(pal);
    // while searching: exact code first, then codes that start with the query, then everything else (sort order kept inside each group)
    if (m.q) {
      const tier = (c) => this._codeTier(c, m.q);
      list = list
        .map((c, i) => [tier(c), i, c])
        .sort((a, b) => a[0] - b[0] || a[1] - b[1])
        .map((x) => x[2]);
    }
    const um = this._get("inUseMode");
    let visible = 0,
      firstVisible = null;
    list.forEach((c, rank) => {
      const el = G.byKey.get(c),
        st = el._st;
      const match = m.set.has(c);
      // in fade mode, search still hides; only "similar" fades
      const searchHit = !m.q || this._searchHit(c, m.q);
      const hide = fade ? !searchHit : !match;
      const dim = fade && searchHit && !match;
      if (st.order !== rank) {
        el.style.order = rank;
        st.order = rank;
      }
      if (st.hide !== hide) {
        el.hidden = hide;
        st.hide = hide;
      }
      if (st.dim !== dim) {
        el.classList.toggle("fade", dim);
        st.dim = dim;
      }
      const iu = um !== "off" && this._inUse.has(c.id),
        ch = this._chosen.has(c.id);
      if (st.iu !== iu) {
        el.classList.toggle("inuse", iu);
        st.iu = iu;
      }
      if (st.ch !== ch) {
        el.classList.toggle("chosen", ch);
        st.ch = ch;
      }
      const isSel = s.selId != null ? c.id === s.selId && (s.selPal == null || c.paletteId === s.selPal) : false;
      if (st.sel !== isSel) {
        el.classList.toggle("sel", isSel);
        el.setAttribute("aria-selected", isSel);
        st.sel = isSel;
      }
      const label = (c.code ? c.code + " · " : "") + c.name + (iu ? ", " + this._t("inUse") : "") + (ch ? ", " + this._t("chosen") : "");
      if (st.label !== label) {
        el.setAttribute("aria-label", label);
        st.label = label;
      }
      if (!hide) {
        visible += match ? 1 : 0;
        if (!firstVisible) firstVisible = el;
      }
    });
    G.empty.hidden = visible > 0 || !!(fade && firstVisible);
    const count = this._q(".count");
    if (count) count.textContent = fmt(this._t("count"), visible, pal.swatches.length);
    // roving tabindex: selected cell if visible, else first visible
    const selEl = G.cells.find((el) => el._st.sel && !el._st.hide);
    const want = G.roving && !G.roving._st.hide && G.roving === this.shadowRoot.activeElement ? G.roving : selEl || firstVisible;
    this._rovingTo(want);
    this._updateInfo();
  }
  _codeTier(c, q) {
    const code = c._code;
    if (!code) return 2;
    const num = /^\d+$/.test(q) && /^\d+$/.test(code);
    if (code === q || (num && stripZeros(code) === stripZeros(q))) return 0;
    if (code.startsWith(q) || (num && stripZeros(code).startsWith(stripZeros(q)))) return 1;
    return 2;
  }
  _searchHit(c, q) {
    if (c._search.includes(q)) return true;
    if (/^\d+$/.test(q) && c._code && /^\d+$/.test(c._code)) return stripZeros(c._code).startsWith(stripZeros(q));
    return false;
  }
  _rovingTo(el) {
    const G = this._grid;
    if (!G || G.roving === el) return;
    if (G.roving) G.roving.tabIndex = -1;
    G.roving = el || null;
    if (el) el.tabIndex = 0;
  }
  _visibleCellsInOrder() {
    const G = this._grid;
    return G.cells.filter((el) => !el._st.hide).sort((a, b) => a._st.order - b._st.order);
  }
  _gridKey(e) {
    const cells = this._visibleCellsInOrder();
    const i = cells.indexOf(e.target);
    if (i < 0) return;
    let cols = 1;
    const top0 = cells[0].offsetTop;
    while (cols < cells.length && cells[cols].offsetTop === top0) cols++;
    let j = i;
    switch (e.key) {
      case "ArrowRight":
        j = i + 1;
        break;
      case "ArrowLeft":
        j = i - 1;
        break;
      case "ArrowDown":
        j = i + cols;
        break;
      case "ArrowUp":
        j = i - cols;
        break;
      case "Home":
        j = 0;
        break;
      case "End":
        j = cells.length - 1;
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        this._pickCell(e.target);
        return;
      default:
        return;
    }
    e.preventDefault();
    j = clamp(j, 0, cells.length - 1);
    const next = cells[j];
    this._rovingTo(next);
    next.focus();
    next.scrollIntoView({ block: "nearest" });
    this._s.hover = next._sw;
    this._updateInfo();
  }
  _scrollToSelected() {
    const G = this._grid;
    if (!G || !this.isConnected) return;
    const el = G.cells.find((c) => c._st.sel && !c._st.hide);
    if (!el) return;
    const grid = G.el;
    grid.scrollTop = el.offsetTop - grid.clientHeight / 2 + el.offsetHeight / 2;
  }

  _updateInfo() {
    if (!this._built || this._built.mode !== "sw") return;
    const s = this._s;
    const sw = s.hover || (s.selId != null ? this._swatchById(s.selId, s.selPal) : null);
    const hex = sw ? sw.hex : s.sel;
    this._q(".isw").style.background = hex;
    const nm = this._q(".iname");
    nm.textContent = sw ? (sw.code ? sw.code + " · " + sw.name : sw.name) : this.colorName(hex) || this._t("customColor");
    const b = this._q(".iuse");
    if (!b) return;
    const on = !!sw && this._inUse.has(sw.id);
    b.classList.toggle("invisible", !sw);
    b.setAttribute("aria-pressed", on);
    b.setAttribute("aria-label", this._t(on ? "unmarkInUse" : "markInUse"));
    b.title = this._t(on ? "unmarkInUse" : "markInUse");
  }
}

if (typeof customElements !== "undefined" && !customElements.get("pica-pica-picker"))
  customElements.define("pica-pica-picker", PicaPicaPicker);
