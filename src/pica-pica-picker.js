// <pica-pica-picker>: compact color picker for pixel-art and craft tools. See README.md for the contract.
// This module keeps the lifecycle, the public API, the option plumbing and the selection; the pure
// logic lives in core/, the drawing and input in view/.
import { normalizeHex } from "./color.js";
import { DEFAULT_PALETTES } from "./palettes.js";
import { MODELS, OPTIONS, optionForAttribute } from "./core/options.js";
import { sortOptions, filterOptions, modelOptions, startSort, startSimilar, greyChroma } from "./core/options.js";
import { DEFAULT_STRINGS, fmt } from "./core/strings.js";
import { acceptPalettes, forget, PaletteCache, swatchByHex, swatchById } from "./core/palette-model.js";
import { initialState, applySelection, selectionOutcome } from "./core/selection.js";
import { nearestXkcd, nearestSwatchName } from "./core/names.js";
import { CONTEXT, registry } from "./view/context.js";
import { Frames } from "./view/frames.js";
import { OptionStore } from "./view/option-store.js";
import { lockOf, modeOf, modelOf, activePaletteOf } from "./view/layout.js";
import { renderShell } from "./view/template.js";
import { updateFooter, updateHexRow, updateSliders } from "./view/values.js";
import { updateSwatches, scrollToSelected } from "./view/swatches.js";
import { wire, onClick, onKey } from "./view/controls.js";

export { DEFAULT_STRINGS };

/** @typedef {import("./core/palette-model.js").NormSwatch} NormSwatch */
/** @typedef {import("./core/palette-model.js").NormPalette} NormPalette */
/** @typedef {import("./core/selection.js").SelectOpts} SelectOpts */
/** @typedef {import("./view/context.js").PickerContext} PickerContext */
/** @typedef {import("./view/context.js").ContextOwner} ContextOwner */

// On a server (SSR) there is no HTMLElement; the class is then inert and nothing is registered.
// Typed to declare the CONTEXT property the constructor sets.
const Base = /** @type {new () => HTMLElement & ContextOwner} */ (typeof HTMLElement === "undefined" ? class {} : HTMLElement);
// Public properties a framework may set on the element before this module upgrades it.
const UPGRADE_PROPS = ["palettes", "inUse", "chosen", "strings", "similarTest", ...Object.keys(OPTIONS), "current"];
// Connected pickers, so a late-loaded Mixer reaches pickers inside other shadow roots too.
const LIVE = /** @type {Set<PicaPicaPicker>} */ (new Set());

export class PicaPicaPicker extends Base {
  _opts = new OptionStore(this);
  /** @type {object[] | null} */ _palettes = null;
  _paletteCache = new PaletteCache();
  /** @type {Set<string>} */ _inUse = new Set();
  /** @type {Set<string>} */ _chosen = new Set();
  /** @type {Record<string, string>} */ _strings = { ...DEFAULT_STRINGS };
  // The applied colour and, when it is a swatch, that swatch's identity.
  _current = "#E34234";
  /** @type {string | null} */ _currentId = null;
  /** @type {string | null} */ _currentPal = null;
  /** @type {unknown} */ _resolvedSelId = undefined;
  _initDone = false;
  _pendingCommit = false;
  _s = initialState(this._current);
  _frames = new Frames();
  /** @type {{ update(): void } | null} */ _mixerInst = null;

  static get observedAttributes() {
    return ["current", ...Object.values(OPTIONS).map((o) => o[0])];
  }

  /**
   * Optional add-on: `import 'pica-pica-picker/mixer'` registers the Mixer tab.
   * @param {import("./view/context.js").MixerRegistration} mixer
   */
  static registerMixer(mixer) {
    registry.mixer = mixer;
    LIVE.forEach((el) => el[CONTEXT].render());
  }

  constructor() {
    super();
    // Values set before upgrade are own data properties that would shadow the accessors: take them out
    // now and apply them through the accessors on first connect.
    /** @type {[string, unknown][]} */
    this._preUpgrade = [];
    const self = /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (this));
    for (const k of UPGRADE_PROPS) {
      if (Object.prototype.hasOwnProperty.call(this, k)) {
        this._preUpgrade.push([k, self[k]]);
        delete self[k];
      }
    }
    this.attachShadow({ mode: "open" });
    this[CONTEXT] = this._context();
    const root = /** @type {ShadowRoot} */ (this.shadowRoot);
    root.addEventListener("click", (e) => onClick(this[CONTEXT], /** @type {MouseEvent} */ (e)));
    root.addEventListener("keydown", (e) => onKey(this[CONTEXT], /** @type {KeyboardEvent} */ (e)));
  }

  /** @returns {PickerContext} */
  _context() {
    const root = /** @type {ShadowRoot} */ (this.shadowRoot);
    return {
      el: this,
      root,
      s: this._s,
      built: null,
      grid: null,
      mixerCorners: null,
      get: (name) => this._opts.get(name),
      setQuiet: (name, v) => this._opts.quiet(name, v),
      t: (key) => this._t(key),
      palettes: () => this._allPalettes(),
      activePalette: () => activePaletteOf(this[CONTEXT]),
      lock: () => lockOf(this[CONTEXT]),
      mode: () => modeOf(this[CONTEXT]),
      models: () => modelOptions(this._opts.get("modelOptions")),
      model: () => modelOf(this[CONTEXT]),
      sorts: () => sortOptions(this._opts.get("sortOptions")),
      filters: () => filterOptions(this._opts.get("filterOptions")),
      grey: () => greyChroma(this._opts.get("greyChroma")),
      swatchById: (id, paletteId) => this._swatchById(id, paletteId),
      idFor: (hex) => this._idFor(hex),
      select: (hex, opts, drag = false) => this._select(hex, opts, drag),
      endDrag: () => this._endDrag(),
      toggleUse: (sw) => this._toggleUse(sw),
      isInUse: (id) => this._inUse.has(id),
      isChosen: (id) => this._chosen.has(id),
      update: () => this._update(),
      render: () => this._render(),
      emit: (type, detail) => this._emit(type, detail),
      emitSort: () => this._emit("sortchange", { sort: this.sort, key: this._s.sortKey, dir: this._s.sortDir }),
      emitSimilar: () => this._emit("similarchange", { similar: this.similar, tolerance: this._s.tol }),
      frame: (key, fn) => this._frames.frame(key, fn),
      flush: () => this._frames.flush(),
      q: (sel) => root.querySelector(sel),
      focused: (el) => !!el && root.activeElement === el,
    };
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
    if (h !== this._current) this._setCurrent(h, this._idFor(h));
    this._resolvedSelId = this._opts.get("selectedId"); // the set colour replaces the swatch; don't snap back to it
    this._setSel(h, { id: this._currentId, paletteId: this._currentPal }, false);
    this._update();
    scrollToSelected(this[CONTEXT]);
  }

  /** Swatch id that is applied; the picker opens with that swatch selected. */
  get selectedId() {
    return this._opts.get("selectedId");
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
    this._palettes = acceptPalettes(v);
    // Re-normalise even when the same (mutated) array or palette objects are passed again.
    this._paletteCache.reset();
    forget(this._palettes || []);
    const s = this._s;
    s.hover = null;
    // Identities from the old palettes must not survive the swap: re-resolve them by hex.
    if (s.selId != null && !this._swatchById(s.selId, s.selPal)) {
      const o = this._idFor(s.sel);
      s.selId = o.id ?? null;
      s.selPal = o.paletteId ?? null;
    }
    if (this._currentId != null && !this._swatchById(this._currentId, this._currentPal))
      this._setCurrent(this._current, this._idFor(this._current));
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

  /** What the person chose, in the form `defaultSort` accepts. */
  get sort() {
    return (this._s.sortDir < 0 ? "-" : "") + this._s.sortKey;
  }
  /** What the person chose, in the form `defaultSimilar` accepts. */
  get similar() {
    const s = this._s;
    return /** @type {string[]} */ ([s.fH && "hue", s.fS && "sat", s.fL && "light"].filter(Boolean));
  }
  /** What the person chose, in the form `defaultTolerance` accepts. */
  get tolerance() {
    return this._s.tol;
  }

  /** Confirm the selection: fires `commit` and makes it current. */
  commit() {
    const s = this._s;
    this._setCurrent(s.sel, { id: s.selId, paletteId: s.selPal });
    this._resolvedSelId = this._opts.get("selectedId");
    this._pendingCommit = false;
    this._update();
    this._emit("commit", this.selected);
  }

  /** Discard the selection: back to current, fires `cancel`. */
  cancel() {
    this._pendingCommit = false; // a drag still under way must not commit on release
    this._setSel(this._current, { id: this._currentId, paletteId: this._currentPal }, false);
    this._update();
    scrollToSelected(this[CONTEXT]);
    this._emit("cancel", { hex: this._current, id: this._currentId, paletteId: this._currentPal });
  }

  /**
   * Name for any color: exact swatch name, else per name-source ("" for none).
   * @param {string} hex
   */
  colorName(hex) {
    const h = normalizeHex(hex);
    if (!h) return "";
    const exact = this._swatchByHex(h);
    if (exact) return exact.name;
    const src = this._opts.get("nameSource");
    if (src === "none") return "";
    const best = src === "palettes" ? nearestSwatchName(h, this._allPalettes()) : nearestXkcd(h);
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
        this._setCurrent(cur, this._idFor(cur));
        this._setSel(cur, { id: this._currentId, paletteId: this._currentPal }, false);
      }
      const self = /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (this));
      for (const [k, v] of this._preUpgrade) self[k] = v;
      this._preUpgrade = [];
      const s = this._s;
      s.pal = s.pal ?? this._opts.get("defaultPalette");
      this._applyStartSort();
      this._applyStartSimilar();
      const dm = this._opts.get("defaultModel");
      s.model = MODELS.includes(dm) ? dm : "rgb";
      this._resolveSelectedId();
    }
    this._applyAccent();
    this._render();
    this._frames.frame("scroll", () => scrollToSelected(this[CONTEXT]));
  }

  disconnectedCallback() {
    LIVE.delete(this);
    // Nothing queued may fire events from a detached picker.
    this._frames.cancel();
    this._pendingCommit = false;
  }

  /**
   * @param {string} name
   * @param {string | null} oldV
   * @param {string | null} newV
   */
  attributeChangedCallback(name, oldV, newV) {
    if (oldV === newV) return;
    if (name === "current") {
      const h = normalizeHex(newV);
      if (h) this.current = h;
      return;
    }
    const opt = optionForAttribute(name);
    if (opt) this._optChanged(opt);
  }

  /* ---------------- option plumbing ---------------- */

  /**
   * @param {string} name
   * @param {unknown} v
   */
  _setOpt(name, v) {
    if (this._opts.set(name, v)) this._optChanged(name);
  }
  /** @param {string} name */
  _optChanged(name) {
    const s = this._s;
    if (name === "accent") return this._applyAccent();
    if (name === "defaultSort" || name === "sortOptions") this._applyStartSort();
    if (name === "defaultSimilar" || name === "defaultTolerance") this._applyStartSimilar();
    if (name === "defaultModel") {
      const m = this._opts.get("defaultModel");
      if (MODELS.includes(m)) s.model = m;
    }
    if (name === "defaultPalette") {
      s.pal = this._opts.get("defaultPalette");
      s.mode = "sw";
    }
    if (name === "selectedId") this._resolveSelectedId();
    if (name === "palette") s.mode = "sw";
    if (!this.isConnected) return;
    this._render();
    if (name === "selectedId" || name === "palette" || name === "defaultPalette")
      this._frames.frame("scroll", () => scrollToSelected(this[CONTEXT]));
  }
  /** @param {string} key */
  _t(key) {
    return this._strings[key] ?? DEFAULT_STRINGS[/** @type {keyof typeof DEFAULT_STRINGS} */ (key)] ?? key;
  }
  _applyAccent() {
    const a = this._opts.get("accent");
    if (a) this.style.setProperty("--ppp-accent", a);
    else this.style.removeProperty("--ppp-accent");
  }
  _applyStartSort() {
    const { key, dir } = startSort(
      this._opts.get("defaultSort"),
      sortOptions(this._opts.get("sortOptions")).map((x) => x.id)
    );
    Object.assign(this._s, { sortKey: key, sortDir: dir });
  }
  _applyStartSimilar() {
    const { tol, ...flags } = startSimilar(this._opts.get("defaultSimilar"), this._opts.get("defaultTolerance"));
    Object.assign(this._s, flags, tol == null ? {} : { tol });
  }

  /* ---------------- model ---------------- */

  /**
   * @param {string} type
   * @param {unknown} detail
   */
  _emit(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }

  /** @returns {NormPalette[]} */
  _allPalettes() {
    return this._paletteCache.of(this.palettes);
  }
  /** @param {string} hex */
  _swatchByHex(hex) {
    return swatchByHex(this._allPalettes(), activePaletteOf(this[CONTEXT]), hex);
  }
  /**
   * @param {string | null | undefined} id
   * @param {string | null} [paletteId]
   */
  _swatchById(id, paletteId) {
    return swatchById(this._allPalettes(), activePaletteOf(this[CONTEXT]), id, paletteId);
  }
  /**
   * A typed or picked hex that equals a swatch keeps that swatch's identity.
   * @param {string} hex
   * @returns {{ id?: string, paletteId?: string }}
   */
  _idFor(hex) {
    const sw = this._swatchByHex(hex);
    return sw ? { id: sw.id, paletteId: sw.paletteId } : {};
  }
  /**
   * @param {string} hex
   * @param {{ id?: string | null, paletteId?: string | null }} who
   */
  _setCurrent(hex, who) {
    this._current = hex;
    this._currentId = who.id ?? null;
    this._currentPal = who.paletteId ?? null;
  }
  _resolveSelectedId() {
    const id = this._opts.get("selectedId");
    if (id == null || id === this._resolvedSelId) return;
    const sw = this._swatchById(String(id));
    if (!sw) return;
    this._resolvedSelId = id;
    this._setCurrent(sw.hex, sw);
    const s = this._s;
    if (sw.paletteId !== activePaletteOf(this[CONTEXT]).id && this._opts.get("palette") == null && !lockOf(this[CONTEXT])) {
      s.pal = sw.paletteId;
      s.mode = "sw";
    }
    this._setSel(sw.hex, { id: sw.id, paletteId: sw.paletteId }, false);
  }

  /**
   * Update the selection and send what that change sends.
   * @param {string} hex
   * @param {SelectOpts} [opts]
   * @param {boolean} [emit]
   * @param {boolean} [drag]
   */
  _setSel(hex, opts = {}, emit = true, drag = false) {
    applySelection(this._s, hex, opts);
    if (!emit) return;
    this._emit("preview", this.selected); // every selection change previews, as documented
    const out = selectionOutcome(!!this._opts.get("confirm"), drag);
    if (out.pending) this._pendingCommit = true;
    if (out.commit) this.commit();
  }
  /**
   * @param {string} hex
   * @param {SelectOpts} opts
   * @param {boolean} [drag]
   */
  _select(hex, opts, drag = false) {
    this._setSel(hex, opts, true, drag);
    this._update();
  }
  _endDrag() {
    if (this._pendingCommit) this.commit();
  }
  /** @param {NormSwatch | null | undefined} sw */
  _toggleUse(sw) {
    if (!sw || this._opts.get("inUseMode") !== "edit") return;
    const on = !this._inUse.has(sw.id);
    if (on) this._inUse.add(sw.id);
    else this._inUse.delete(sw.id);
    this._update();
    this._emit("inusechange", { id: sw.id, paletteId: sw.paletteId, hex: sw.hex, inUse: on, all: [...this._inUse] });
  }

  /* ---------------- drawing ---------------- */

  /** Rebuild the shadow DOM for the current layout. */
  _render() {
    if (!this.isConnected) return;
    const ctx = this[CONTEXT];
    const { mode, model } = renderShell(ctx);
    ctx.built = { mode, model };
    ctx.grid = null;
    wire(ctx);
    this._mixerInst = mode === "mixer" && registry.mixer ? registry.mixer.mount(this, ctx.q(".mixer-host")) : null;
    this._update();
  }

  /** Bring values up to date without rebuilding. */
  _update() {
    const ctx = this[CONTEXT];
    if (!this.isConnected || !ctx.built) return;
    updateFooter(ctx);
    if (ctx.built.mode === "all") updateSliders(ctx);
    else if (ctx.built.mode === "mixer") {
      if (this._mixerInst) this._mixerInst.update();
      updateHexRow(ctx);
    } else updateSwatches(ctx);
  }
}

// Option accessors, once on the prototype (properties with their own accessor above are skipped).
for (const name of Object.keys(OPTIONS)) {
  if (Object.prototype.hasOwnProperty.call(PicaPicaPicker.prototype, name)) continue;
  Object.defineProperty(PicaPicaPicker.prototype, name, {
    configurable: true,
    /** @this {PicaPicaPicker} */
    get() {
      return this._opts.get(name);
    },
    /** @this {PicaPicaPicker} @param {unknown} v */
    set(v) {
      this._setOpt(name, v);
    },
  });
}

if (typeof customElements !== "undefined" && !customElements.get("pica-pica-picker"))
  customElements.define("pica-pica-picker", PicaPicaPicker);
