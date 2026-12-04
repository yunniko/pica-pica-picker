// <pica-pica-picker>: compact color picker for pixel-art and craft tools. See README.md for the contract.
// This module keeps the lifecycle, the public API, the option plumbing and the selection; the pure
// logic lives in core/, the drawing and input in view/.
import { normalizeHex } from "./color.js";
import { DEFAULT_PALETTES } from "./palettes.js";
import { MODELS, OPTIONS, optionForAttribute, enumProblem } from "./core/options.js";
import { sortOptions, startSort, startSimilar } from "./core/options.js";
import { DEFAULT_STRINGS, fmt } from "./core/strings.js";
import { acceptPalettes, forget, PaletteCache, swatchByHex, swatchById } from "./core/palette-model.js";
import { initialState, applySelection, selectionOutcome } from "./core/selection.js";
import { nearestXkcd, nearestSwatchName, loadXkcd } from "./core/names.js";
import { warnOnce } from "./core/diagnostics.js";
import { Marks } from "./core/marks.js";
import { applyAccent, applyStates } from "./view/theme.js";
import { Updates } from "./view/updates.js";
import { CURRENT_VALUES, defineCurrentValues, toleranceOf } from "./view/current-values.js";
import { CONTEXT, registry } from "./view/context.js";
import { createContext } from "./view/picker-context.js";
import { Frames } from "./view/frames.js";
import { OptionStore, defineOptionAccessors } from "./view/option-store.js";
import { lockOf, activePaletteOf } from "./view/layout.js";
import { syncShell } from "./view/shell.js";
import { updateFooter, updateHexRow, updateSliders, loadNames } from "./view/values.js";
import { updateSwatches } from "./view/swatches.js";
import { scrollToSelected, observeGrid, unobserveGrid } from "./view/grid.js";
import { listen } from "./view/controls.js";
import { syncRove } from "./view/keys.js";

export { DEFAULT_STRINGS };

/** @typedef {import("./core/palette-model.js").NormSwatch} NormSwatch */
/** @typedef {import("./core/palette-model.js").NormPalette} NormPalette */
/** @typedef {import("./core/selection.js").SelectOpts} SelectOpts */
/** @typedef {import("./view/context.js").PickerContext} PickerContext */
/** @typedef {import("./view/context.js").ContextOwner} ContextOwner */

// On a server (SSR) there is no HTMLElement; the class is then inert and nothing is registered.
// Typed to declare the CONTEXT property the constructor sets.
const Base = /** @type {new () => HTMLElement & ContextOwner} */ (typeof HTMLElement === "undefined" ? class {} : HTMLElement);
// Public properties a framework may set on the element before this module upgrades it, in the order they
// apply: palettes and options first, then the current values, the swatch id and the colour.
const UPGRADE_PROPS = ["palettes", "inUse", "chosen", "strings", ...Object.keys(OPTIONS), ...CURRENT_VALUES, "selectedId", "current"];
// Attributes that set a current value rather than an option.
const VALUE_ATTRS = ["current", "selected-id", "palette"];

export class PicaPicaPicker extends Base {
  _opts = new OptionStore();
  /** @type {object[] | null} */ _palettes = null;
  _paletteCache = new PaletteCache();
  _inUse = new Marks();
  _chosen = new Marks();
  /** @type {Record<string, string>} */ _strings = { ...DEFAULT_STRINGS };
  // The applied colour and, when it is a swatch, that swatch's identity.
  _current = "#E34234";
  /** @type {string | null} */ _currentId = null;
  /** @type {string | null} */ _currentPal = null;
  /** An assigned `selectedId` that no palette has yet; it applies when one does. @type {string | null} */
  _pendingId = null;
  /** `selectedId` resolved since the last DOM update, so a `current` in the same batch does not undo it. */
  _idInBatch = false;
  /** Settings the person or the host chose; their default-* option no longer moves them. @type {Set<string>} */
  _touched = new Set();
  _initDone = false;
  _pendingCommit = false;
  _s = initialState(this._current);
  _frames = new Frames();
  _updates = new Updates((job) => this._flush(job));

  static get observedAttributes() {
    return [...VALUE_ATTRS, ...Object.values(OPTIONS).map((o) => o[0])];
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
    this._states = this.attachInternals?.().states;
    this[CONTEXT] = createContext.call(this);
    listen(this[CONTEXT]);
  }

  /* ---------------- public API ---------------- */

  /**
   * Applied color "#RRGGBB". Like `<input>.value`: an assignment applies at once, the person may change it
   * later, and no event fires for it. The colour keeps the identity of the live or applied swatch with that
   * hex, else the active palette's match, else it is a free colour (D010).
   */
  get current() {
    return this._current;
  }
  set current(v) {
    const h = normalizeHex(v);
    if (!h) {
      if (v != null) warnOnce("current", `current: ${JSON.stringify(v)} is not a colour`);
      return;
    }
    if (this._idInBatch) return; // a selectedId assigned in the same batch wins
    const who = this._identityFor(h);
    const s = this._s;
    if (h === this._current && h === s.sel && who.id === this._currentId && s.selId === who.id && s.selPal === who.paletteId) return;
    this._pendingCommit = false;
    this._setCurrent(h, who);
    this._setSel(h, who, false);
    this._updates.schedule("update");
    this._updates.schedule("scroll");
  }

  /** The applied swatch's id. Assigning one applies that swatch; an id no palette has waits until one does. */
  get selectedId() {
    return this._currentId;
  }
  set selectedId(v) {
    this._pendingId = v == null ? null : String(v);
    this._resolvePending();
  }

  /** Selection not yet committed: { hex, id, paletteId }. */
  get selected() {
    return { hex: this._s.sel, id: this._s.selId, paletteId: this._s.selPal };
  }

  /** Palettes: [{ id, name, swatches|colors: [{ id?, name, hex, code? }] }]. `[]` is none; null is the built-ins. */
  get palettes() {
    return this._palettes ?? DEFAULT_PALETTES;
  }
  set palettes(v) {
    this._palettes = acceptPalettes(v);
    // Re-normalise even when the same (mutated) array or palette objects are passed again.
    this._paletteCache.reset();
    forget(this._palettes || []);
    const s = this._s;
    s.hover = null;
    // Identities from the old palettes must not survive the swap: re-resolve them by hex.
    if (s.selId == null || !this._swatchById(s.selId, s.selPal)) {
      const o = this._idFor(s.sel);
      s.selId = o.id ?? null;
      s.selPal = o.paletteId ?? null;
    }
    if (this._currentId == null || !this._swatchById(this._currentId, this._currentPal))
      this._setCurrent(this._current, this._idFor(this._current));
    this._resolvePending();
    this._updates.schedule("render");
  }

  /** Swatches marked "in use" (corner mark): ids, or `{ id, paletteId }` for one palette's swatch. */
  get inUse() {
    return this._inUse.list();
  }
  set inUse(v) {
    this._inUse.assign(v);
    this._updates.schedule("update");
  }

  /** Swatches marked "chosen" (tick mark), like `inUse`. Moves nothing in the grid. */
  get chosen() {
    return this._chosen.list();
  }
  set chosen(v) {
    this._chosen.assign(v);
    this._updates.schedule("update");
  }

  /** Replace any visible or ARIA text. Unset keys keep the English default. */
  get strings() {
    return { ...this._strings };
  }
  set strings(v) {
    this._strings = { ...DEFAULT_STRINGS, ...(v || {}) };
    this[CONTEXT].ver++; // every region's text changes
    this._updates.schedule("render");
  }

  /** Resolves once the DOM shows every change made so far. */
  get updateComplete() {
    return this._updates.complete;
  }

  /** Confirm the selection: fires `commit` and makes it current. */
  commit() {
    const s = this._s;
    this._setCurrent(s.sel, { id: s.selId, paletteId: s.selPal });
    this._pendingId = null; // the person's choice replaces an id still waiting for its palette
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
    // like the native dialog's cancel, it does not bubble (D016): listen on the picker itself
    this._emit("cancel", { hex: this._current, id: this._currentId, paletteId: this._currentPal }, false);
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

  /** Resolves once nearest-colour names are available and shown (at once unless `nameSource` is "xkcd"). */
  get namesReady() {
    return this._opts.get("nameSource") === "xkcd" ? loadXkcd().then(() => this._updates.complete) : Promise.resolve();
  }

  /* ---------------- lifecycle ---------------- */

  connectedCallback() {
    registry.live.add(this[CONTEXT]); // a Mixer loaded later reaches it, even inside another shadow root
    // Starting values apply once; moving the element in the DOM keeps what the person chose.
    if (!this._initDone) {
      this._initDone = true;
      const self = /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (this));
      for (const [k, v] of this._preUpgrade) self[k] = v;
      this._preUpgrade = [];
      const s = this._s,
        t = this._touched;
      if (!t.has("pal")) s.pal = this._opts.get("defaultPalette");
      if (!t.has("sort")) this._applyStartSort();
      if (!t.has("similar")) this._optChanged("defaultSimilar");
      if (!t.has("tol")) s.tol = toleranceOf(this._opts.get("defaultTolerance"), s.tol);
      if (!t.has("model")) this._optChanged("defaultModel");
      // the starting colour, given or default, selects the swatch it matches
      if (this._currentId == null) this._setCurrent(this._current, this._idFor(this._current));
      if (s.sel === this._current && s.selId == null)
        this._setSel(this._current, { id: this._currentId, paletteId: this._currentPal }, false);
      this._resolvePending();
    }
    applyStates(this._states, this._opts.get("theme"), this._opts.get("touch"));
    loadNames(this[CONTEXT]);
    this._updates.flush();
    this._render();
    applyAccent(this._rootEl(), this._opts.get("accent"));
    observeGrid(this[CONTEXT]);
    this._frames.frame("scroll", () => scrollToSelected(this[CONTEXT]));
  }

  disconnectedCallback() {
    registry.live.delete(this[CONTEXT]);
    // Nothing queued may fire events from a detached picker.
    this._frames.cancel();
    unobserveGrid(this[CONTEXT]);
    this[CONTEXT].mixer?.destroy?.(); // drops the Mixer's caches; a reconnect rebuilds them on demand
    this._pendingCommit = false;
  }

  /**
   * @param {string} name
   * @param {string | null} oldV
   * @param {string | null} newV
   */
  attributeChangedCallback(name, oldV, newV) {
    if (oldV === newV) return;
    if (name === "current") this.current = /** @type {string} */ (newV);
    else if (name === "selected-id") this.selectedId = newV;
    else if (name === "palette") this.palette = newV;
    else {
      const opt = optionForAttribute(name);
      if (opt && this._opts.fromAttribute(opt, newV)) this._optChanged(opt);
    }
  }

  /* ---------------- option plumbing ---------------- */

  /**
   * @param {string} name
   * @param {unknown} v
   */
  _setOpt(name, v) {
    if (this._opts.fromProperty(name, v)) this._optChanged(name);
  }
  /**
   * An option's live value changed. A default-* option moves its setting only while nobody has chosen one;
   * other options never reset what the person chose unless it is no longer on offer (D010).
   * @param {string} name
   */
  _optChanged(name) {
    const s = this._s,
      t = this._touched;
    const bad = enumProblem(name, this._opts.get(name));
    if (bad) warnOnce(name, bad);
    if (name === "accent") return applyAccent(this._rootEl(), this._opts.get("accent"));
    if (name === "theme" || name === "touch") applyStates(this._states, this._opts.get("theme"), this._opts.get("touch"));
    if (name === "theme") return;
    if (name === "nameSource" || name === "showName") loadNames(this[CONTEXT]);
    if ((name === "defaultSort" && !t.has("sort")) || (name === "sortOptions" && !this._sortOffered())) this._applyStartSort();
    if (name === "defaultSimilar" && !t.has("similar")) {
      const { fH, fS, fL } = startSimilar(this._opts.get("defaultSimilar"), null);
      Object.assign(s, { fH, fS, fL });
    }
    if (name === "defaultTolerance" && !t.has("tol")) s.tol = toleranceOf(this._opts.get("defaultTolerance"), s.tol);
    if (name === "defaultModel" && !t.has("model")) {
      const m = this._opts.get("defaultModel");
      if (MODELS.includes(m)) s.model = m;
    }
    if (name === "defaultPalette" && !t.has("pal")) s.pal = this._opts.get("defaultPalette");
    this._updates.schedule("render");
  }
  /** @param {string} key */
  _t(key) {
    return this._strings[key] ?? DEFAULT_STRINGS[/** @type {keyof typeof DEFAULT_STRINGS} */ (key)] ?? key;
  }
  /** @param {unknown} v a sort in the `defaultSort` form */
  _sortFrom(v) {
    const { key, dir } = startSort(
      v,
      sortOptions(this._opts.get("sortOptions")).map((x) => x.id)
    );
    return { sortKey: key, sortDir: dir };
  }
  _applyStartSort() {
    Object.assign(this._s, this._sortFrom(this._opts.get("defaultSort")));
  }
  /** Whether the sort shown is still one the buttons offer. */
  _sortOffered() {
    const k = this._s.sortKey;
    return k === "default" || sortOptions(this._opts.get("sortOptions")).some((x) => x.id === k);
  }

  /* ---------------- model ---------------- */

  /**
   * @param {string} type
   * @param {unknown} detail
   * @param {boolean} [bubbles]
   */
  _emit(type, detail, bubbles = true) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles, composed: bubbles }));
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
  /**
   * The identity a colour assigned to `current` keeps: the live or applied swatch with that hex, else the
   * active palette's match, else none (a free colour).
   * @param {string} hex
   * @returns {{ id?: string | null, paletteId?: string | null }}
   */
  _identityFor(hex) {
    const s = this._s;
    if (s.sel === hex && s.selId != null) return { id: s.selId, paletteId: s.selPal };
    if (this._current === hex && this._currentId != null) return { id: this._currentId, paletteId: this._currentPal };
    return this._idFor(hex);
  }
  /** Apply a waiting `selectedId` if a palette now has it. */
  _resolvePending() {
    const id = this._pendingId;
    const sw = id == null ? null : this._swatchById(id);
    if (!sw) return;
    this._pendingId = null;
    this._idInBatch = true;
    const s = this._s;
    if (sw.id === this._currentId && sw.paletteId === this._currentPal && s.selId === sw.id && s.selPal === sw.paletteId) return;
    this._pendingCommit = false;
    this._setCurrent(sw.hex, sw);
    // the swatch's palette is shown, unless `only` pins another view
    if (sw.paletteId !== activePaletteOf(this[CONTEXT]).id && !lockOf(this[CONTEXT])) {
      s.pal = sw.paletteId;
      s.mode = "sw";
    }
    this._setSel(sw.hex, { id: sw.id, paletteId: sw.paletteId }, false);
    this._updates.schedule("render");
    this._updates.schedule("scroll");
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
    const on = this._inUse.toggle(sw);
    this._update();
    this._emit("inusechange", { id: sw.id, paletteId: sw.paletteId, hex: sw.hex, inUse: on, all: this._inUse.list() });
  }

  /* ---------------- drawing ---------------- */

  /**
   * The batched DOM update (see `updateComplete`).
   * @param {import("./view/updates.js").Job} job
   */
  _flush(job) {
    this._idInBatch = false;
    if (this._pendingId != null && this.isConnected)
      warnOnce("selectedId", `selected-id: no palette has a swatch with id ${JSON.stringify(this._pendingId)}; it applies when one does`);
    if (job.render) this._render();
    else if (job.update) this._update();
    if (job.scroll) this._frames.frame("scroll", () => scrollToSelected(this[CONTEXT]));
  }
  /** The internal root, where the accent is set; null before the first render. */
  _rootEl() {
    return /** @type {HTMLElement | null} */ (this.shadowRoot?.querySelector(".root") ?? null);
  }

  /** Bring the shell's structure up to date (only changed regions are rebuilt), then its values. */
  _render() {
    if (!this.isConnected) return;
    const ctx = this[CONTEXT];
    ctx.built = syncShell(ctx);
    this._update();
  }

  /** Bring values up to date without rebuilding. */
  _update() {
    const ctx = this[CONTEXT];
    if (!this.isConnected || !ctx.built) return;
    updateFooter(ctx);
    if (ctx.built.mode === "all") updateSliders(ctx);
    else if (ctx.built.mode === "mixer") {
      if (ctx.mixer) ctx.mixer.update();
      updateHexRow(ctx);
    } else updateSwatches(ctx);
    syncRove(ctx);
  }
}

defineOptionAccessors(PicaPicaPicker.prototype);
defineCurrentValues(PicaPicaPicker.prototype);

if (typeof customElements !== "undefined" && !customElements.get("pica-pica-picker"))
  customElements.define("pica-pica-picker", PicaPicaPicker);
