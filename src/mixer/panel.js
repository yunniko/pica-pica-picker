// The Mixer panel: a hue ring with a rotatable shape whose corners are hues, a lightness slider and
// shape / lock / mix-mode buttons. Mounted by the picker into its Mixer tab.
import { clamp } from "../util.js";
import { html, ico, setHtml, Raw } from "../view/html.js";
import { CONTEXT } from "../view/context.js";
import { hexToRel, relToHex, warpPos, warpVal } from "./gamut.js";
import { SHAPES, moveCorner, regularCorners, verts, inPoly, polyWeights } from "./geometry.js";
import { mixHS } from "./pigments.js";
import { mixGrid, paintPixels } from "./image.js";

/** @typedef {import("./geometry.js").Corner} Corner */
/** @typedef {{ phi: number, x: number, y: number, free?: boolean }} Tri rotation in degrees, the point on the unit disc, and whether it lies outside the shape */

const STYLE = `
.mx-field{position:relative;margin:0 auto;touch-action:none;cursor:crosshair}
.mx-ring{position:absolute;inset:0;border-radius:50%}
.mx-cover{position:absolute;border-radius:50%;background:var(--ppp-bg)}
.mx-rk{position:absolute;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px #000;pointer-events:none}
.mx-shape,.mx-over{position:absolute;transform-origin:50% 50%}
.mx-shape canvas{width:100%;height:100%;display:block}
.mx-over{pointer-events:none}
.mx-mark{position:absolute;width:12px;height:12px;margin:-6px 0 0 -6px;border:2px solid #fff;box-shadow:0 0 0 1px #000}
.mx-mark.free{width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;border-style:dashed}
.mx-h{position:absolute;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;background:var(--ppp-bg);border:2px solid #fff;box-shadow:0 0 0 1px #000;box-sizing:border-box}
.mx-field:focus-visible{outline:2px solid var(--ppp-focus);outline-offset:2px;border-radius:50%}
.mx-shp svg{width:var(--ico);height:var(--ico)}
`;

export class Mixer {
  /**
   * @param {import("../view/context.js").ContextOwner} picker
   * @param {HTMLElement} host
   */
  constructor(picker, host) {
    const ctx = picker[CONTEXT];
    /** @type {import("../view/context.js").PickerContext} */
    this.ctx = ctx;
    this.host = host;
    const sel = ctx.s.sel,
      r = hexToRel(sel);
    /** @type {Tri} */
    this.tri = { phi: r.h, x: 0, y: 0 };
    this.L = r.l;
    /** @type {string | null} */
    this.last = null;
    /** @type {string} */
    this.shape = SHAPES[ctx.get("shape")] !== undefined ? ctx.get("shape") : "triangle";
    /** @type {string} */
    this.mode = ctx.get("mixMode") === "paint" ? "paint" : "light";
    /** @type {Corner[] | null} */
    this.corners = ctx.mixerCorners && ctx.mixerCorners.shape === this.shape ? ctx.mixerCorners.corners : null; // survives re-renders
    this.lockCorners = !!ctx.get("lockCorners");
    this.lockPos = !!ctx.get("lockPosition");
    this.syncFrom(sel);
    this.build();
  }
  N() {
    return SHAPES[this.shape];
  }
  cornersOf() {
    const N = this.N();
    return N ? (this.corners && this.corners.length === N ? this.corners : regularCorners(N)) : null;
  }
  k() {
    return clamp(Number(this.ctx.get("lightnessBias")) || 0, 0, 100) / 100;
  }
  geom() {
    const touch = this.ctx.get("touch"),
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
      phi = (((r.h - c0.a) % 360) + 360) % 360,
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
    const g = this.geom(),
      shapeIds = Object.keys(SHAPES);
    const box = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w) =>
      `left:${x}px;top:${y}px;width:${w}px;height:${w}px`;
    const rk = g.ringW - 2;
    setHtml(
      this.host,
      html`${new Raw(`<style>${STYLE}</style>`)}
        <div
          class="mx-field"
          tabindex="0"
          role="slider"
          aria-label="Color mixer"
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
        <div class="row" style="flex-wrap:wrap">
          ${shapeIds.map((id) => html`<button class="seg mx-shp" data-shape="${id}" aria-label="${id}" title="${id}">${ico(id)}</button>`)}
          <span style="width:6px"></span>
          <button class="seg mx-shp" data-lock="corners"></button>
          <button class="seg mx-shp" data-lock="position"></button>
          <span class="spacer"></span>
          <button class="seg mx-shp" data-mix="light" title="Mix like light: toward grey" aria-label="Mix like light: toward grey">
            ${ico("bulb")}
          </button>
          <button
            class="seg mx-shp"
            data-mix="paint"
            title="Mix like paint: blue + yellow = green"
            aria-label="Mix like paint: blue + yellow = green"
          >
            ${ico("brush")}
          </button>
        </div>
        <div class="slider">
          <span class="lbl" aria-hidden="true">L</span>
          <div class="track">
            <div class="bar"></div>
            <div class="knob"></div>
            <input type="range" class="mx-l" min="0" max="1000" aria-label="Lightness" />
          </div>
          <span class="mono muted" style="width:3.5ch;text-align:right"></span>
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
    this.wire();
    this.update();
  }
  wire() {
    const f = /** @type {HTMLElement} */ (this.field);
    /** @type {string | null} */
    let drag = null;
    /** @type {PointerEvent | null} */
    let last = null;
    /** @param {PointerEvent} e */
    const local = (e) => {
      const r = f.getBoundingClientRect(),
        g = this.geom(),
        dx = e.clientX - (r.left + r.width / 2),
        dy = e.clientY - (r.top + r.height / 2);
      const ph = (Math.PI / 180) * this.tri.phi,
        cs = Math.cos(ph),
        sn = Math.sin(ph);
      return { dx, dy, g, lx: (dx * cs + dy * sn) / g.R, ly: (-dx * sn + dy * cs) / g.R };
    };
    /** @param {PointerEvent} e */
    const hit = (e) => {
      const { dx, dy, g } = local(e),
        corners = this.cornersOf();
      if (corners && !this.lockCorners) {
        const ph = (Math.PI / 180) * this.tri.phi,
          cs = Math.cos(ph),
          sn = Math.sin(ph),
          hitR = this.ctx.get("touch") ? 22 : 10;
        let best = -1,
          bd = Infinity;
        verts(corners).forEach(([vx, vy], i) => {
          const d = Math.hypot((vx * cs - vy * sn) * g.R - dx, (vx * sn + vy * cs) * g.R - dy);
          if (d < bd) {
            bd = d;
            best = i;
          }
        });
        if (bd <= hitR) return "corner:" + best;
      }
      if (Math.hypot(dx, dy) > g.R + 1) return this.lockPos ? null : "ring";
      return "shape";
    };
    /** @param {PointerEvent} e */
    const apply = (e) => {
      const { dx, dy, lx, ly } = local(e),
        corners = this.cornersOf();
      if (drag === "ring") {
        let a = (Math.atan2(dx, -dy) * 180) / Math.PI;
        if (a < 0) a += 360;
        const c = polyWeights(this.tri.x, this.tri.y, corners);
        this.tri = { phi: a, x: c.x, y: c.y };
      } else if (/** @type {string} */ (drag).startsWith("corner:")) {
        const i = Number(/** @type {string} */ (drag).slice(7));
        this.corners = moveCorner(/** @type {Corner[]} */ (corners), i, lx, ly, 0.06);
        const c = polyWeights(this.tri.x, this.tri.y, this.corners);
        this.tri = { phi: this.tri.phi, x: c.x, y: c.y };
        this.ctx.mixerCorners = { shape: this.shape, corners: this.corners };
        this.ctx.emit("cornerschange", { corners: this.corners.map((k) => ({ ...k })) });
      } else {
        const c = polyWeights(lx, ly, corners);
        this.tri = { phi: this.tri.phi, x: c.x, y: c.y };
      }
      this.pick(true);
    };
    /** @type {number | null} */
    let pid = null; // one pointer drives a drag; a second finger or pen is ignored until it ends
    f.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      f.focus();
      if (drag) return;
      drag = hit(e);
      if (!drag) return;
      pid = e.pointerId;
      last = null;
      try {
        f.setPointerCapture(e.pointerId);
      } catch (err) {
        /* ignore */
      }
      apply(e);
    });
    f.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== pid) return;
      last = e;
      // through the picker's frame queue, which its disconnectedCallback clears
      this.ctx.frame("mixerField", () => {
        if (last && drag) apply(last);
      });
    });
    /** @param {PointerEvent} [e] */
    const end = (e) => {
      if (!drag || (e && e.pointerId !== pid)) return;
      // A release applies the last move first; a cancel drops it (the queued frame sees drag === null).
      if (e && e.type === "pointerup") this.ctx.flush();
      drag = null;
      pid = null;
      last = null;
      this.ctx.endDrag();
    };
    f.addEventListener("pointerup", end);
    f.addEventListener("pointercancel", end);
    f.addEventListener("lostpointercapture", end);
    f.addEventListener("keydown", (e) => {
      const st = e.shiftKey ? 0.1 : 0.02;
      let { x, y, phi } = this.tri;
      if (e.key === "ArrowLeft") x -= st;
      else if (e.key === "ArrowRight") x += st;
      else if (e.key === "ArrowUp") y -= st;
      else if (e.key === "ArrowDown") y += st;
      else if (e.key === "PageUp") phi = (phi + (e.shiftKey ? 30 : 5)) % 360;
      else if (e.key === "PageDown") phi = (phi + 360 - (e.shiftKey ? 30 : 5)) % 360;
      else return;
      e.preventDefault();
      keyMoved = true;
      if (this.lockPos) phi = this.tri.phi;
      const c = polyWeights(x, y, this.cornersOf());
      this.tri = { phi, x: c.x, y: c.y };
      this.pick(true);
    });
    // Only a key that moved the point ends a step; Tab arriving from elsewhere must not commit.
    let keyMoved = false;
    f.addEventListener("keyup", () => {
      if (keyMoved) {
        keyMoved = false;
        this.ctx.endDrag();
      }
    });
    /** @param {string} sel */
    this._qa("[data-shape]").forEach((b) =>
      b.addEventListener("click", () => {
        // picking the active shape again resets dragged corners to the regular shape
        const changed = this.shape !== b.dataset.shape;
        this.shape = /** @type {string} */ (b.dataset.shape);
        this.corners = null;
        this.ctx.mixerCorners = null;
        this.ctx.setQuiet("shape", this.shape);
        const c = polyWeights(this.tri.x, this.tri.y, this.cornersOf());
        this.tri = { phi: this.tri.phi, x: c.x, y: c.y };
        if (changed) this.ctx.emit("shapechange", { shape: this.shape });
        this.pick(false);
      })
    );
    this._qa("[data-lock]").forEach((b) =>
      b.addEventListener("click", () => {
        if (b.dataset.lock === "corners") this.lockCorners = !this.lockCorners;
        else this.lockPos = !this.lockPos;
        this.ctx.setQuiet("lockCorners", this.lockCorners);
        this.ctx.setQuiet("lockPosition", this.lockPos);
        this.ctx.emit("lockchange", { lockCorners: this.lockCorners, lockPosition: this.lockPos });
        this.update();
      })
    );
    this._qa("[data-mix]").forEach((b) =>
      b.addEventListener("click", () => {
        this.mode = /** @type {string} */ (b.dataset.mix);
        this.ctx.setQuiet("mixMode", this.mode);
        this.ctx.emit("mixchange", { mode: this.mode });
        this.pick(false);
      })
    );
    const lin = /** @type {HTMLInputElement} */ (this.host.querySelector(".mx-l"));
    lin.addEventListener("input", () =>
      this.ctx.frame("mxL", () => {
        // Keep hue and saturation from the start of the drag: re-reading them from the rounded hex each step
        // drifts, and at L = 0 or 1 (pure black or white) loses them for good.
        const sel = this.ctx.s.sel;
        if (!this._lhs || this._lhs.from !== sel) {
          const r = hexToRel(sel, this.tri.phi);
          /** @type {{ h: number, s: number, from?: string } | undefined} */
          this._lhs = { h: r.h, s: r.s };
        }
        const l = warpVal(Number(lin.value) / 1000, this.k());
        this.L = l;
        this.last = relToHex(this._lhs.h, this._lhs.s, l);
        this._lhs.from = this.last;
        this.ctx.select(this.last, {}, true);
      })
    );
    lin.addEventListener("change", () => {
      this.ctx.flush();
      this.ctx.endDrag();
    });
  }
  /** @param {boolean} drag */
  pick(drag) {
    const m = mixHS(this.tri, this.cornersOf(), this.mode);
    this.last = relToHex(m.h, m.s, this.L);
    this.ctx.select(this.last, {}, drag);
  }
  image() {
    const g = this.geom(),
      corners = this.cornersOf(),
      paint = this.mode === "paint",
      w = Math.max(16, Math.round(2 * g.R * (paint ? 0.4 : 0.6)));
    const ck = corners ? corners.map((c) => Math.round(c.a * 10) + ":" + Math.round(c.r * 100)).join(",") : "circle";
    const mkey = [Math.round(this.tri.phi * 10), this.mode, ck, w].join("|");
    if (!this.mixCache || this.mixCache.key !== mkey) {
      this.mixCache = { key: mkey, hs: mixGrid(this.tri.phi, corners, this.mode, w), w };
      this.imgKey = null;
    }
    const key = mkey + "|" + Math.round(this.L * 1000);
    if (this.imgKey === key) return;
    this.imgKey = key;
    const cv = /** @type {HTMLCanvasElement} */ (this.canvas);
    if (cv.width !== w) {
      cv.width = w;
      cv.height = w;
    }
    const ctx = /** @type {CanvasRenderingContext2D} */ (cv.getContext("2d")),
      im = ctx.createImageData(w, w);
    paintPixels(im.data, this.mixCache.hs, w, this.L);
    ctx.putImageData(im, 0, 0);
  }
  update() {
    /** @param {string} q */
    const sel = this.ctx.s.sel;
    if (sel !== this.last) {
      this.syncFrom(sel);
      this.last = sel;
    }
    const g = this.geom(),
      corners = this.cornersOf(),
      k = this.k(),
      f = (this.tri.phi * Math.PI) / 180,
      rm = (g.D / 2 - g.ringW / 2) / (g.D / 2);
    const V = corners ? verts(corners) : null;
    const clip = V
      ? "polygon(" + V.map(([x, y]) => (50 + 50 * x).toFixed(2) + "% " + (50 + 50 * y).toFixed(2) + "%").join(", ") + ")"
      : "circle(50%)";
    setHtml(
      this._q(".mx-handles"),
      V && !this.lockCorners
        ? html`${V.map(([x, y]) => html`<div class="mx-h" style="${`left:${50 + 50 * x}%;top:${50 + 50 * y}%`}"></div>`)}`
        : html``
    );
    const lc = this._q('[data-lock="corners"]'),
      lp = this._q('[data-lock="position"]');
    setHtml(lc, ico(this.lockCorners ? "lock" : "unlock"));
    lc.setAttribute("aria-pressed", String(this.lockCorners));
    lc.title = this.lockCorners ? "Corners locked" : "Lock corners (drag corner handles to reshape)";
    lc.setAttribute("aria-label", lc.title);
    setHtml(lp, ico(this.lockPos ? "pin" : "pinOff"));
    lp.setAttribute("aria-pressed", String(this.lockPos));
    lp.title = this.lockPos
      ? "Position locked: colours from elsewhere show where they sit on the wheel"
      : "Lock position (shape stops turning)";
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
    mk.title = this.tri.free ? "Selected color (set outside the mixer)" : "";
    /** @type {HTMLElement} */ (this.field).setAttribute("aria-valuenow", String(Math.round(Math.hypot(this.tri.x, this.tri.y) * 100)));
    /** @type {HTMLElement} */ (this.field).setAttribute(
      "aria-valuetext",
      `Hue ${Math.round(this.tri.phi)}°, ${this.shape}, ${this.mode} mix`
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
    const pos = warpPos(this.L, k);
    knob.style.left = pos * 100 + "%";
    if (!this.ctx.focused(lin)) lin.value = String(Math.round(pos * 1000));
    /** @type {HTMLElement} */ (/** @type {HTMLElement} */ (linBox.parentElement).querySelector(".mono")).textContent =
      Math.round(this.L * 100) + "%";
    this.image();
  }
}
