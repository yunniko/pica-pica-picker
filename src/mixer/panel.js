// The Mixer panel: a hue ring with a rotatable shape whose corners are hues, a lightness slider and
// shape / lock / mix-mode buttons. Mounted by the picker into its Mixer tab. Input lives in input.js.
import { clamp, wrapDeg } from "../util.js";
import { fmt } from "../core/strings.js";
import { html, ico, setHtml, patchHtml } from "../view/html.js";
import { MIXER_ICONS } from "./icons.js";

/** A Mixer icon (D013: they ship only with the Mixer). @param {string} name */
const mico = (name) => ico(name, "", MIXER_ICONS);
import { hexToRel, relToHex, warpPos, warpVal } from "./gamut.js";
import { SHAPES, regularCorners, verts, inPoly } from "./geometry.js";
import { mixHS } from "./pigments.js";
import { mixGrid, paintPixels } from "./image.js";
import { MIXER_STRINGS } from "./strings.js";
import { adoptMixerSheet } from "./styles.js";
import { wireMixer } from "./input.js";

/** @typedef {import("./geometry.js").Corner} Corner */
/** @typedef {{ phi: number, x: number, y: number, free?: boolean }} Tri rotation in degrees, the point on the unit disc, and whether it lies outside the shape */

export class Mixer {
  /**
   * @param {import("../view/context.js").PickerHost} picker the only way the Mixer reaches the picker (D014)
   * @param {HTMLElement} host
   */
  constructor(picker, host) {
    this.picker = picker;
    this.host = host;
    const sel = picker.selection(),
      r = hexToRel(sel);
    /** @type {Tri} */
    this.tri = { phi: r.h, x: 0, y: 0 };
    this.L = r.l;
    /** @type {string | null} */
    this.last = null;
    /** @type {string} */
    this.shape = SHAPES[picker.option("shape")] !== undefined ? picker.option("shape") : "triangle";
    /** @type {string} */
    this.mode = picker.option("mixMode") === "paint" ? "paint" : "light";
    /** @type {Corner[] | null} */
    this.corners = picker.panelState.corners?.shape === this.shape ? picker.panelState.corners.corners : null; // survives re-renders
    this.lockCorners = !!picker.option("lockCorners");
    this.lockPos = !!picker.option("lockPosition");
    /** a pointer drag is running: the image is painted at half resolution */
    this.dragging = false;
    this.syncFrom(sel);
    this.build();
  }
  /**
   * Interface text: the host's `strings`, else the Mixer's English default.
   * @param {keyof typeof MIXER_STRINGS} key
   */
  t(key) {
    const v = this.picker.t(key);
    return v === key ? MIXER_STRINGS[key] : v;
  }
  N() {
    return SHAPES[this.shape];
  }
  cornersOf() {
    const N = this.N();
    return N ? (this.corners && this.corners.length === N ? this.corners : regularCorners(N)) : null;
  }
  k() {
    return clamp(Number(this.picker.option("lightnessBias")) || 0, 0, 100) / 100;
  }
  geom() {
    const touch = this.picker.option("touch"),
      D = touch ? 240 : 196,
      ringW = touch ? 22 : 14;
    return { D, ringW, R: D / 2 - ringW };
  }
  // Marker + lightness for a colour that arrives from elsewhere (other tab, hex, host).
  // Position unlocked: the shape turns so corner 0 carries the hue. Locked: the shape stays and the marker
  // sits where the colour is on the wheel (angle = hue, distance = saturation), even outside the shape.
  /** @param {string} hex */
  syncFrom(hex) {
    const r = hexToRel(hex, this.tri.phi),
      corners = this.cornersOf();
    this.L = r.l;
    this.last = hex;
    /** @param {number} phi @param {boolean} free */
    const polar = (phi, free) => {
      const d = ((r.h - phi) * Math.PI) / 180;
      return { phi, x: r.s * Math.sin(d), y: -r.s * Math.cos(d), free };
    };
    if (this.lockPos) {
      this.tri = polar(this.tri.phi, !!corners);
      return;
    }
    if (r.s < 0.01) {
      this.tri = { phi: this.tri.phi, x: 0, y: 0, free: corners ? !inPoly(0, 0, verts(corners)) : false };
      return;
    }
    if (!corners) {
      this.tri = { phi: r.h, x: 0, y: -r.s };
      return;
    }
    const c0 = corners[0],
      phi = wrapDeg(r.h - c0.a),
      V0 = verts([c0])[0];
    /** @param {number} t */
    const sat = (t) => mixHS({ phi, x: t * V0[0], y: t * V0[1] }, corners, "light").s;
    if (sat(1) + 0.005 < r.s || !inPoly(V0[0] * 0.5, V0[1] * 0.5, verts(corners))) {
      this.tri = polar(phi, true);
      return;
    }
    let lo = 0,
      hi = 1;
    for (let i = 0; i < 24; i++) {
      const m = (lo + hi) / 2;
      sat(m) < r.s ? (lo = m) : (hi = m);
    }
    const t = (lo + hi) / 2;
    this.tri = { phi, x: t * V0[0], y: t * V0[1] };
  }
  /**
   * One element of the panel; the panel builds them all, so a miss is a bug.
   * @param {string} sel
   */
  _q(sel) {
    const el = this.host.querySelector(sel);
    if (!(el instanceof HTMLElement)) throw new Error(`Mixer: no element ${sel}`);
    return el;
  }
  /** @param {string} sel */
  _qa(sel) {
    return /** @type {NodeListOf<HTMLElement>} */ (this.host.querySelectorAll(sel));
  }
  build() {
    adoptMixerSheet(this.host);
    const g = this.geom(),
      shapeIds = /** @type {(keyof typeof SHAPES)[]} */ (Object.keys(SHAPES));
    const box = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w) =>
      `left:${x}px;top:${y}px;width:${w}px;height:${w}px`;
    const rk = g.ringW - 2;
    setHtml(
      this.host,
      html`<div
          class="mx-field"
          tabindex="0"
          role="slider"
          aria-label="${this.t("mixer_field")}"
          aria-valuemin="0"
          aria-valuemax="100"
          style="${`width:${g.D}px;height:${g.D}px`}"
        >
          <div class="mx-ring"></div>
          <div class="mx-cover" style="${`inset:${g.ringW}px`}"></div>
          <div class="mx-rk" style="${`width:${rk}px;height:${rk}px;margin:${-rk / 2}px 0 0 ${-rk / 2}px`}"></div>
          <div class="mx-shape" style="${box(g.D / 2 - g.R, g.D / 2 - g.R, 2 * g.R)}"><canvas></canvas></div>
          <div class="mx-over" style="${box(g.D / 2 - g.R, g.D / 2 - g.R, 2 * g.R)}">
            <div class="mx-handles"></div>
            <div class="mx-mark"></div>
          </div>
        </div>
        <div class="row mx-row">
          <span class="grp" role="group" aria-label="${this.t("mixer_shapes")}" data-rove="shape">
            ${shapeIds.map((id) => {
              const word = this.t(/** @type {keyof typeof MIXER_STRINGS} */ ("mixer_" + id));
              return html`<button class="seg mx-shp" data-shape="${id}" aria-label="${word}" title="${word}">${mico(id)}</button>`;
            })}
          </span>
          <button class="seg mx-shp" data-lock="corners"></button>
          <button class="seg mx-shp" data-lock="position"></button>
          <span class="spacer"></span>
          <span class="grp" role="group" aria-label="${this.t("mixer_mix")}" data-rove="mix">
            <button class="seg mx-shp" data-mix="light" title="${this.t("mixer_light")}" aria-label="${this.t("mixer_light")}">
              ${mico("bulb")}
            </button>
            <button class="seg mx-shp" data-mix="paint" title="${this.t("mixer_paint")}" aria-label="${this.t("mixer_paint")}">
              ${mico("brush")}
            </button>
          </span>
        </div>
        <div class="slider">
          <span class="lbl" aria-hidden="true">L</span>
          <div class="track">
            <div class="bar"></div>
            <div class="knob"></div>
            <input type="range" class="mx-l" min="0" max="1000" aria-label="${this.t("mixer_lightness")}" />
          </div>
          <span class="mono muted mx-lv" aria-hidden="true"></span>
        </div>`
    );
    const ring = Array.from({ length: 25 }, (_, j) => relToHex(j * 15, 1, 0.72) + " " + j * 15 + "deg");
    this._q(".mx-ring").style.background = "conic-gradient(from 0deg, " + ring.join(", ") + ")";
    this.field = this._q(".mx-field");
    this.canvas = /** @type {HTMLCanvasElement} */ (this.host.querySelector("canvas"));
    /** @type {{ key: string, hs: Float32Array, w: number } | null} */
    this.mixCache = null;
    /** @type {string | null} */
    this.imgKey = null;
    /** @type {ImageData | null} */
    this.im = null;
    wireMixer(this);
    this.update();
  }
  /** @param {boolean} drag */
  pick(drag) {
    const m = mixHS(this.tri, this.cornersOf(), this.mode);
    this.last = relToHex(m.h, m.s, this.L);
    this.picker.select(this.last, drag);
  }
  image() {
    const g = this.geom(),
      corners = this.cornersOf(),
      paint = this.mode === "paint",
      full = Math.max(16, Math.round(2 * g.R * (paint ? 0.4 : 0.6))),
      w = this.dragging ? Math.max(16, full >> 1) : full;
    // light mixing turns with the shape, so its grid is computed once at rotation 0 (D014)
    const gphi = paint ? this.tri.phi : 0;
    const ck = corners ? corners.map((c) => Math.round(c.a * 10) + ":" + Math.round(c.r * 100)).join(",") : "circle";
    const mkey = [Math.round(gphi * 10), this.mode, ck, w].join("|");
    if (!this.mixCache || this.mixCache.key !== mkey) {
      this.mixCache = { key: mkey, hs: mixGrid(gphi, corners, this.mode, w), w };
      this.imgKey = null;
    }
    const dphi = this.tri.phi - gphi;
    const key = mkey + "|" + Math.round(this.L * 1000) + "|" + Math.round(dphi * 10);
    if (this.imgKey === key) return;
    this.imgKey = key;
    const cv = /** @type {HTMLCanvasElement} */ (this.canvas);
    if (cv.width !== w) {
      cv.width = w;
      cv.height = w;
    }
    const c2 = /** @type {CanvasRenderingContext2D} */ (cv.getContext("2d"));
    if (!this.im || this.im.width !== w) this.im = c2.createImageData(w, w);
    paintPixels(this.im.data, this.mixCache.hs, w, this.L, dphi);
    c2.putImageData(this.im, 0, 0);
  }
  /** Corner handles: one focusable element per corner while corners are unlocked; moved, not rebuilt. */
  handles() {
    const corners = this.cornersOf(),
      V = corners && !this.lockCorners ? verts(corners) : [],
      box = this._q(".mx-handles");
    if (box.children.length !== V.length)
      setHtml(
        box,
        html`${V.map(
          (_, i) =>
            html`<div class="mx-h" tabindex="0" role="slider" data-i="${i}" aria-label="${fmt(this.t("mixer_corner"), i + 1)}"></div>`
        )}`
      );
    V.forEach(([x, y], i) => {
      const h = /** @type {HTMLElement} */ (box.children[i]),
        c = /** @type {Corner[]} */ (corners)[i];
      h.style.left = 50 + 50 * x + "%";
      h.style.top = 50 + 50 * y + "%";
      h.setAttribute("aria-valuetext", fmt(this.t("mixer_cornerValue"), Math.round(c.a), Math.round(c.r * 100)));
    });
  }
  update() {
    const sel = this.picker.selection();
    if (sel !== this.last) this.syncFrom(sel);
    const g = this.geom(),
      corners = this.cornersOf(),
      k = this.k(),
      f = (this.tri.phi * Math.PI) / 180,
      rm = (g.D / 2 - g.ringW / 2) / (g.D / 2);
    const V = corners ? verts(corners) : null;
    const clip = V
      ? "polygon(" + V.map(([x, y]) => (50 + 50 * x).toFixed(2) + "% " + (50 + 50 * y).toFixed(2) + "%").join(", ") + ")"
      : "circle(50%)";
    this.handles();
    const lc = this._q('[data-lock="corners"]'),
      lp = this._q('[data-lock="position"]');
    patchHtml(lc, mico(this.lockCorners ? "lock" : "unlock"));
    lc.setAttribute("aria-pressed", String(this.lockCorners));
    lc.title = this.t(this.lockCorners ? "mixer_cornersLocked" : "mixer_lockCorners");
    lc.setAttribute("aria-label", lc.title);
    patchHtml(lp, mico(this.lockPos ? "pin" : "pinOff"));
    lp.setAttribute("aria-pressed", String(this.lockPos));
    lp.title = this.t(this.lockPos ? "mixer_positionLocked" : "mixer_lockPosition");
    lp.setAttribute("aria-label", lp.title);
    const shape = this._q(".mx-shape"),
      over = this._q(".mx-over");
    shape.style.transform = over.style.transform = `rotate(${this.tri.phi}deg)`;
    shape.style.clipPath = clip;
    const rk = this._q(".mx-rk");
    rk.style.left = 50 + 50 * rm * Math.sin(f) + "%";
    rk.style.top = 50 - 50 * rm * Math.cos(f) + "%";
    const mk = this._q(".mx-mark");
    mk.style.left = 50 + 50 * this.tri.x + "%";
    mk.style.top = 50 + 50 * this.tri.y + "%";
    mk.classList.toggle("free", !!this.tri.free);
    mk.title = this.tri.free ? this.t("mixer_outside") : "";
    const field = /** @type {HTMLElement} */ (this.field);
    field.setAttribute("aria-valuenow", String(Math.round(Math.hypot(this.tri.x, this.tri.y) * 100)));
    field.setAttribute(
      "aria-valuetext",
      fmt(
        this.t("mixer_fieldValue"),
        Math.round(this.tri.phi),
        this.t(/** @type {keyof typeof MIXER_STRINGS} */ ("mixer_" + this.shape)),
        this.t(this.mode === "paint" ? "mixer_paintWord" : "mixer_lightWord")
      )
    );
    this._qa("[data-shape]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.shape === this.shape)));
    this._qa("[data-mix]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mix === this.mode)));
    const cur = hexToRel(sel, this.tri.phi);
    const lin = /** @type {HTMLInputElement} */ (this.host.querySelector(".mx-l")),
      linBox = /** @type {HTMLElement} */ (lin.parentElement),
      bar = /** @type {HTMLElement} */ (linBox.querySelector(".bar")),
      knob = /** @type {HTMLElement} */ (linBox.querySelector(".knob"));
    bar.style.background =
      "linear-gradient(90deg, " + Array.from({ length: 11 }, (_, j) => relToHex(cur.h, cur.s, warpVal(j / 10, k))).join(", ") + ")";
    const pos = warpPos(this.L, k),
      pct = Math.round(this.L * 100) + "%";
    knob.style.left = pos * 100 + "%";
    if (!this.picker.focused(lin)) lin.value = String(Math.round(pos * 1000));
    lin.setAttribute("aria-valuetext", pct); // the slider's 0–1000 steps are not what the reader sees
    this._q(".mx-lv").textContent = pct;
    this.image();
  }
  /** The panel is gone: drop its images. The pigment cache is shared by every picker and capped, so it stays. */
  destroy() {
    this.im = null;
    this.mixCache = null;
  }
}
