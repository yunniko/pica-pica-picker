// Optional add-on: `import 'pica-pica-picker/mixer'` adds the Mixer tab (experimental).
// A hue ring with a rotatable shape (triangle, square, pentagon, hexagon or circle). Corners are hues;
// inside, they mix like light (perceptual, toward grey) or like paint (Kubelka–Munk via spectral.js).
// Lightness is a separate slider whose distribution favours mid tones (option lightnessBias 0–100).
import { PicaPicaPicker } from "./pica-pica-picker.js";
import { hexToOklab, rgbToHex } from "./color.js";
import spectral from "./vendor/spectral.js";
import { icon } from "./icons.js";

const SHAPES = { triangle: 3, square: 4, pentagon: 5, hexagon: 6, circle: 0 };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const enc = (x) => 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055);

/* ---------- color helpers ---------- */
function oklabToRgb(L, a, b) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3,
    m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3,
    s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((x) => Math.sign(x) * enc(Math.abs(x)));
}
function cmax(L, h) {
  if (L <= 0.0001 || L >= 0.9999) return 0;
  const r = (h * Math.PI) / 180,
    c = Math.cos(r),
    sn = Math.sin(r);
  let lo = 0,
    hi = 0.4;
  for (let i = 0; i < 18; i++) {
    const m = (lo + hi) / 2;
    oklabToRgb(L, m * c, m * sn).every((v) => v > -0.5 && v < 255.5) ? (lo = m) : (hi = m);
  }
  return lo;
}
let CM = null;
function cmFast(L, h) {
  if (!CM) {
    CM = new Float32Array(51 * 360);
    for (let i = 0; i <= 50; i++) for (let j = 0; j < 360; j++) CM[i * 360 + j] = cmax(i / 50, j);
  }
  const li = clamp(L * 50, 0, 50),
    i0 = Math.min(49, Math.floor(li)),
    fl = li - i0;
  const hh = ((h % 360) + 360) % 360,
    j0 = Math.floor(hh) % 360,
    j1 = (j0 + 1) % 360,
    fh = hh - Math.floor(hh);
  const at = (i, j) => CM[i * 360 + j];
  return (at(i0, j0) * (1 - fh) + at(i0, j1) * fh) * (1 - fl) + (at(i0 + 1, j0) * (1 - fh) + at(i0 + 1, j1) * fh) * fl;
}
const relToHex = (h, s, l) => {
  const C = s * cmFast(l, h),
    r = (h * Math.PI) / 180;
  return rgbToHex(oklabToRgb(l, C * Math.cos(r), C * Math.sin(r)));
};
function hexToRel(hex, prevH) {
  const { L, a, b } = hexToOklab(hex),
    C = Math.hypot(a, b);
  let h = (Math.atan2(b, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  const cm = cmFast(L, h),
    s = cm > 1e-5 ? Math.min(1, C / cm) : 0;
  return { h: s < 0.01 && prevH != null ? prevH : h, s, l: L };
}
// lightness distribution: blend of linear and smootherstep, k = 0–1
const warpPos = (v, k) => (1 - k) * v + k * (v * v * v * (v * (v * 6 - 15) + 10));
function warpVal(t, k) {
  let lo = 0,
    hi = 1;
  for (let i = 0; i < 22; i++) {
    const m = (lo + hi) / 2;
    warpPos(m, k) < t ? (lo = m) : (hi = m);
  }
  return (lo + hi) / 2;
}

/* ---------- geometry ---------- */
// Move corner i toward (lx, ly). The corner may go anywhere in the disc, through the centre too,
// as long as the outline stays a simple (non-self-crossing) polygon with a little room between parts.
// If the target is not allowed, it stops at the last allowed point on the way, so it never jumps.
function moveCorner(corners, i, lx, ly, GAP) {
  const toXY = (c) => [c.r * Math.sin((c.a * Math.PI) / 180), -c.r * Math.cos((c.a * Math.PI) / 180)];
  const V = corners.map(toXY),
    n = V.length;
  const seg = (p, a, b) => {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]);
  };
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const hits = (a, b, c, d) => cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
  const ok = (W) => {
    for (let k = 0; k < n; k++)
      for (let e = 0; e < n; e++) {
        const e2 = (e + 1) % n;
        if (e !== k && e2 !== k && seg(W[k], W[e], W[e2]) < GAP) return false;
        if (k < e && Math.abs(k - e) > 1 && !(k === 0 && e === n - 1) && hits(W[k], W[(k + 1) % n], W[e], W[e2])) return false;
      }
    return true;
  };
  let r = Math.hypot(lx, ly);
  if (r > 1) {
    lx /= r;
    ly /= r;
  }
  const from = V[i],
    at = (t) => {
      const W = V.slice();
      W[i] = [from[0] + (lx - from[0]) * t, from[1] + (ly - from[1]) * t];
      return W;
    };
  // walk the path: stop at the first blocked point, so the corner can't hop over a narrow blocked band
  const steps = Math.max(1, Math.ceil(Math.hypot(lx - from[0], ly - from[1]) / (GAP / 3)));
  let t = 1;
  for (let s = 1; s <= steps; s++)
    if (!ok(at(s / steps))) {
      let lo = (s - 1) / steps,
        hi = s / steps;
      for (let k = 0; k < 10; k++) {
        const m = (lo + hi) / 2;
        ok(at(m)) ? (lo = m) : (hi = m);
      }
      t = lo;
      break;
    }
  const [x, y] = at(t)[i],
    rr = Math.hypot(x, y);
  const a = rr < 1e-4 ? corners[i].a : ((((Math.atan2(x, -y) * 180) / Math.PI) % 360) + 360) % 360;
  return corners.map((c, j) => (j === i ? { a, r: Math.max(0.001, Math.min(1, rr)) } : c));
}
// corners: [{ a, r }] — angle offset from the rotation (deg, clockwise from top) and radius 0–1. null = circle.
const regularCorners = (N) => Array.from({ length: N }, (_, i) => ({ a: (i * 360) / N, r: 1 }));
const verts = (corners) => corners.map((c) => [c.r * Math.sin((c.a * Math.PI) / 180), -c.r * Math.cos((c.a * Math.PI) / 180)]);
function inPoly(x, y, V) {
  let inside = false;
  for (let i = 0, j = V.length - 1; i < V.length; j = i++) {
    const [xi, yi] = V[i],
      [xj, yj] = V[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function clampPoly(x, y, V) {
  if (inPoly(x, y, V)) return [x, y, true];
  let best = null,
    bd = Infinity;
  for (let i = 0; i < V.length; i++) {
    const A = V[i],
      B = V[(i + 1) % V.length],
      dx = B[0] - A[0],
      dy = B[1] - A[1];
    const t = clamp(((x - A[0]) * dx + (y - A[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    const px = A[0] + t * dx,
      py = A[1] + t * dy,
      d = (px - x) ** 2 + (py - y) ** 2;
    if (d < bd) {
      bd = d;
      best = [px, py, false];
    }
  }
  return best;
}
// mean value coordinates (Floater): smooth for any simple polygon; = barycentric for the triangle
function mvc(x, y, V) {
  const n = V.length,
    d = V.map((v) => [v[0] - x, v[1] - y]),
    r = d.map((q) => Math.hypot(q[0], q[1]));
  for (let i = 0; i < n; i++) if (r[i] < 1e-9) return V.map((_, j) => (j === i ? 1 : 0));
  const tn = new Array(n);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n,
      A = d[i][0] * d[j][1] - d[j][0] * d[i][1],
      D = d[i][0] * d[j][0] + d[i][1] * d[j][1];
    if (Math.abs(A) < 1e-12 && D < 0) {
      const w = V.map(() => 0),
        s = r[i] + r[j];
      w[i] = r[j] / s;
      w[j] = r[i] / s;
      return w;
    }
    tn[i] = (r[i] * r[j] - D) / A;
  }
  let w = V.map((_, i) => (tn[(i - 1 + n) % n] + tn[i]) / r[i]),
    sum = w.reduce((a, b) => a + b, 0);
  w = w.map((v) => Math.max(0, v / sum));
  sum = w.reduce((a, b) => a + b, 0) || 1;
  return w.map((v) => v / sum);
}
function polyWeights(x, y, corners) {
  if (!corners) {
    const r = Math.hypot(x, y),
      rc = Math.min(1, r),
      ang = r < 1e-9 ? 0 : Math.atan2(x, -y);
    return { r: rc, ang: (ang * 180) / Math.PI, x: rc * Math.sin(ang), y: -rc * Math.cos(ang), inside: r <= 1 };
  }
  const V = verts(corners),
    [cx, cy, inside] = clampPoly(x, y, V);
  return { w: mvc(cx, cy, V), x: cx, y: cy, inside };
}
const PIG = {};
function pigment(h) {
  const key = ((Math.round(h) % 360) + 360) % 360;
  if (!PIG[key]) {
    let lo = 0.25,
      hi = 0.99;
    for (let i = 0; i < 28; i++) {
      const m1 = lo + (hi - lo) / 3,
        m2 = hi - (hi - lo) / 3;
      cmax(m1, key) < cmax(m2, key) ? (lo = m1) : (hi = m2);
    }
    // 92% of max chroma: exact sRGB primaries sit on kinks of the spectral model
    const col = new spectral.Color(relToHex(key, 0.92, (lo + hi) / 2));
    col.tintingStrength = 1 / Math.sqrt(col.luminance); // equal strength: light pigments shouldn't swamp dark ones
    PIG[key] = col;
  }
  return PIG[key];
}
let CENTER = null;
function centerPigment() {
  if (!CENTER) {
    CENTER = spectral.mix(...Array.from({ length: 12 }, (_, i) => [pigment(i * 30), 1]));
    CENTER.tintingStrength = 1 / Math.sqrt(CENTER.luminance);
  }
  return CENTER;
}
const CPIG = {};
// a corner pulled inward mixes its pigment toward the neutral
function cornerPigment(h, r) {
  if (r >= 0.995) return pigment(h);
  // Mix at the quantised distance the cache is keyed on, so a state always gives the same colour.
  const rq = Math.round(r * 40) / 40;
  const key = (((Math.round(h) % 360) + 360) % 360) + "|" + Math.round(r * 40);
  if (!CPIG[key]) {
    const col = spectral.mix([pigment(h), rq], [centerPigment(), 1 - rq]);
    col.tintingStrength = 1 / Math.sqrt(col.luminance);
    CPIG[key] = col;
  }
  return CPIG[key];
}
function mixHS(tri, corners, mode) {
  const c = polyWeights(tri.x, tri.y, corners),
    u = (h) => [Math.cos((h * Math.PI) / 180), Math.sin((h * Math.PI) / 180)];
  const hues = corners ? corners.map((k) => tri.phi + k.a) : [tri.phi + c.ang];
  const sats = corners ? corners.map((k) => k.r) : [1];
  const ws = corners ? c.w : [c.r];
  if (mode !== "paint") {
    let vx = 0,
      vy = 0;
    hues.forEach((h, i) => {
      const p = u(h);
      vx += ws[i] * sats[i] * p[0];
      vy += ws[i] * sats[i] * p[1];
    });
    const s = Math.min(1, Math.hypot(vx, vy));
    let h = (Math.atan2(vy, vx) * 180) / Math.PI;
    if (h < 0) h += 360;
    return { h: s < 1e-6 ? tri.phi : h, s };
  }
  const parts = [];
  hues.forEach((h, i) => {
    if (ws[i] > 1e-4) parts.push([cornerPigment(h, sats[i]), ws[i]]);
  });
  if (!corners && c.r < 1 - 1e-4) parts.push([centerPigment(), 1 - c.r]);
  const lab = spectral.mix(...parts).OKLab,
    C = Math.hypot(lab[1], lab[2]);
  let h = (Math.atan2(lab[2], lab[1]) * 180) / Math.PI;
  if (h < 0) h += 360;
  const cm = cmFast(lab[0], h);
  return { h: C < 1e-4 ? tri.phi : h, s: cm > 1e-5 ? Math.min(1, C / cm) : 0 };
}
function polyPoints(N, cx, cy, rad, unit) {
  const n = N || 32;
  return Array.from({ length: n }, (_, i) => {
    const a = (i * 2 * Math.PI) / n;
    return (cx + rad * Math.sin(a)).toFixed(2) + unit + " " + (cy - rad * Math.cos(a)).toFixed(2) + unit;
  });
}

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

class Mixer {
  constructor(picker, host) {
    this.p = picker;
    this.host = host;
    const sel = picker._s.sel,
      r = hexToRel(sel);
    this.tri = { phi: r.h, x: 0, y: 0 };
    this.L = r.l;
    this.last = null;
    this.shape = SHAPES[picker._get("shape")] !== undefined ? picker._get("shape") : "triangle";
    this.mode = picker._get("mixMode") === "paint" ? "paint" : "light";
    this.corners = picker._mixerCorners && picker._mixerCorners.shape === this.shape ? picker._mixerCorners.corners : null; // survives re-renders
    this.lockCorners = !!picker._get("lockCorners");
    this.lockPos = !!picker._get("lockPosition");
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
    return clamp(Number(this.p._get("lightnessBias")) || 0, 0, 100) / 100;
  }
  geom() {
    const touch = this.p._get("touch"),
      D = touch ? 240 : 196,
      ringW = touch ? 22 : 14;
    return { D, ringW, R: D / 2 - ringW };
  }
  // Marker + lightness for a colour that arrives from elsewhere (other tab, hex, host).
  // Position unlocked: the shape turns so corner 0 carries the hue. Locked: the shape stays and the marker
  // sits where the colour is on the wheel (angle = hue, distance = saturation), even outside the shape.
  syncFrom(hex) {
    const r = hexToRel(hex, this.tri.phi),
      corners = this.cornersOf();
    this.L = r.l;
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
  build() {
    const g = this.geom(),
      N = this.N(),
      shapeIds = Object.keys(SHAPES);
    this.host.innerHTML = `<style>${STYLE}</style>
      <div class="mx-field" tabindex="0" role="slider" aria-label="Color mixer" aria-valuemin="0" aria-valuemax="100" style="width:${g.D}px;height:${g.D}px">
        <div class="mx-ring"></div><div class="mx-cover" style="inset:${g.ringW}px"></div>
        <div class="mx-rk" style="width:${g.ringW - 2}px;height:${g.ringW - 2}px;margin:${-(g.ringW - 2) / 2}px 0 0 ${-(g.ringW - 2) / 2}px"></div>
        <div class="mx-shape" style="left:${g.D / 2 - g.R}px;top:${g.D / 2 - g.R}px;width:${2 * g.R}px;height:${2 * g.R}px"><canvas></canvas></div>
        <div class="mx-over" style="left:${g.D / 2 - g.R}px;top:${g.D / 2 - g.R}px;width:${2 * g.R}px;height:${2 * g.R}px"><div class="mx-handles"></div><div class="mx-mark"></div></div>
      </div>
      <div class="row" style="flex-wrap:wrap">
        ${shapeIds.map((id) => `<button class="seg mx-shp" data-shape="${id}" aria-label="${id}" title="${id}">${icon(id)}</button>`).join("")}
        <span style="width:6px"></span>
        <button class="seg mx-shp" data-lock="corners"></button>
        <button class="seg mx-shp" data-lock="position"></button>
        <span class="spacer"></span>
        <button class="seg mx-shp" data-mix="light" title="Mix like light: toward grey" aria-label="Mix like light: toward grey">${icon("bulb")}</button>
        <button class="seg mx-shp" data-mix="paint" title="Mix like paint: blue + yellow = green" aria-label="Mix like paint: blue + yellow = green">${icon("brush")}</button>
      </div>
      <div class="slider"><span class="lbl" aria-hidden="true">L</span>
        <div class="track"><div class="bar"></div><div class="knob"></div><input type="range" class="mx-l" min="0" max="1000" aria-label="Lightness"></div>
        <span class="mono muted" style="width:3.5ch;text-align:right"></span></div>`;
    const ring = Array.from({ length: 25 }, (_, j) => relToHex(j * 15, 1, 0.72) + " " + j * 15 + "deg");
    this.host.querySelector(".mx-ring").style.background = "conic-gradient(from 0deg, " + ring.join(", ") + ")";
    this.field = this.host.querySelector(".mx-field");
    this.canvas = this.host.querySelector("canvas");
    this.mixCache = null;
    this.imgKey = null;
    this.wire();
    this.update();
  }
  wire() {
    const f = this.field;
    let drag = null,
      raf = 0,
      last = null;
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
    const hit = (e) => {
      const { dx, dy, g } = local(e),
        corners = this.cornersOf();
      if (corners && !this.lockCorners) {
        const ph = (Math.PI / 180) * this.tri.phi,
          cs = Math.cos(ph),
          sn = Math.sin(ph),
          hitR = this.p._get("touch") ? 22 : 10;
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
    const apply = (e) => {
      const { dx, dy, lx, ly } = local(e),
        corners = this.cornersOf();
      if (drag === "ring") {
        let a = (Math.atan2(dx, -dy) * 180) / Math.PI;
        if (a < 0) a += 360;
        const c = polyWeights(this.tri.x, this.tri.y, corners);
        this.tri = { phi: a, x: c.x, y: c.y };
      } else if (drag.startsWith("corner:")) {
        const i = Number(drag.slice(7));
        this.corners = moveCorner(corners, i, lx, ly, 0.06);
        const c = polyWeights(this.tri.x, this.tri.y, this.corners);
        this.tri = { phi: this.tri.phi, x: c.x, y: c.y };
        this.p._mixerCorners = { shape: this.shape, corners: this.corners };
        this.p._emit("cornerschange", { corners: this.corners.map((k) => ({ ...k })) });
      } else {
        const c = polyWeights(lx, ly, corners);
        this.tri = { phi: this.tri.phi, x: c.x, y: c.y };
      }
      this.pick(true);
    };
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
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          if (last && drag) apply(last);
        });
    });
    const end = (e) => {
      if (!drag || (e && e.pointerId !== pid)) return;
      drag = null;
      pid = null;
      last = null;
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      this.p._endDrag();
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
        this.p._endDrag();
      }
    });
    this.host.querySelectorAll("[data-shape]").forEach((b) =>
      b.addEventListener("click", () => {
        // picking the active shape again resets dragged corners to the regular shape
        const changed = this.shape !== b.dataset.shape;
        this.shape = b.dataset.shape;
        this.corners = null;
        this.p._mixerCorners = null;
        this.p._opt.shape = this.shape;
        const c = polyWeights(this.tri.x, this.tri.y, this.cornersOf());
        this.tri = { phi: this.tri.phi, x: c.x, y: c.y };
        if (changed) this.p._emit("shapechange", { shape: this.shape });
        this.pick(false);
      })
    );
    this.host.querySelectorAll("[data-lock]").forEach((b) =>
      b.addEventListener("click", () => {
        if (b.dataset.lock === "corners") this.lockCorners = !this.lockCorners;
        else this.lockPos = !this.lockPos;
        this.p._opt.lockCorners = this.lockCorners;
        this.p._opt.lockPosition = this.lockPos;
        this.p._emit("lockchange", { lockCorners: this.lockCorners, lockPosition: this.lockPos });
        this.update();
      })
    );
    this.host.querySelectorAll("[data-mix]").forEach((b) =>
      b.addEventListener("click", () => {
        this.mode = b.dataset.mix;
        this.p._opt.mixMode = this.mode;
        this.p._emit("mixchange", { mode: this.mode });
        this.pick(false);
      })
    );
    const lin = this.host.querySelector(".mx-l");
    lin.addEventListener("input", () =>
      this.p._frame("mxL", () => {
        // Keep hue and saturation from the start of the drag: re-reading them from the rounded hex each step
        // drifts, and at L = 0 or 1 (pure black or white) loses them for good.
        const sel = this.p._s.sel;
        if (!this._lhs || this._lhs.from !== sel) {
          const r = hexToRel(sel, this.tri.phi);
          this._lhs = { h: r.h, s: r.s };
        }
        const l = warpVal(Number(lin.value) / 1000, this.k());
        this.L = l;
        this.last = relToHex(this._lhs.h, this._lhs.s, l);
        this._lhs.from = this.last;
        this.p._select(this.last, {}, true);
      })
    );
    lin.addEventListener("change", () => {
      this.p._flush();
      this.p._endDrag();
    });
  }
  pick(drag) {
    const m = mixHS(this.tri, this.cornersOf(), this.mode);
    this.last = relToHex(m.h, m.s, this.L);
    this.p._select(this.last, {}, drag);
  }
  image() {
    const g = this.geom(),
      corners = this.cornersOf(),
      paint = this.mode === "paint",
      w = Math.max(16, Math.round(2 * g.R * (paint ? 0.4 : 0.6)));
    const ck = corners ? corners.map((c) => Math.round(c.a * 10) + ":" + Math.round(c.r * 100)).join(",") : "circle";
    const mkey = [Math.round(this.tri.phi * 10), this.mode, ck, w].join("|");
    if (!this.mixCache || this.mixCache.key !== mkey) {
      const hs = new Float32Array(w * w * 2).fill(-1);
      for (let py = 0; py < w; py++)
        for (let px = 0; px < w; px++) {
          const x = ((px + 0.5) / w) * 2 - 1,
            y = ((py + 0.5) / w) * 2 - 1;
          if (x * x + y * y > 1.1) continue;
          const m = mixHS({ phi: this.tri.phi, x, y }, corners, this.mode),
            o = (py * w + px) * 2;
          hs[o] = m.h;
          hs[o + 1] = m.s;
        }
      this.mixCache = { key: mkey, hs, w };
      this.imgKey = null;
    }
    const key = mkey + "|" + Math.round(this.L * 1000);
    if (this.imgKey === key) return;
    this.imgKey = key;
    const cv = this.canvas;
    if (cv.width !== w) {
      cv.width = w;
      cv.height = w;
    }
    const ctx = cv.getContext("2d"),
      im = ctx.createImageData(w, w),
      d = im.data,
      hs = this.mixCache.hs;
    for (let q = 0; q < w * w; q++) {
      const h = hs[q * 2];
      if (h < 0) continue;
      const C = hs[q * 2 + 1] * cmFast(this.L, h),
        r = (h * Math.PI) / 180,
        rgb = oklabToRgb(this.L, C * Math.cos(r), C * Math.sin(r)),
        o = q * 4;
      d[o] = rgb[0];
      d[o + 1] = rgb[1];
      d[o + 2] = rgb[2];
      d[o + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
  }
  update() {
    const sel = this.p._s.sel;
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
    this.host.querySelector(".mx-handles").innerHTML =
      V && !this.lockCorners ? V.map(([x, y]) => `<div class="mx-h" style="left:${50 + 50 * x}%;top:${50 + 50 * y}%"></div>`).join("") : "";
    const lc = this.host.querySelector('[data-lock="corners"]'),
      lp = this.host.querySelector('[data-lock="position"]');
    lc.innerHTML = icon(this.lockCorners ? "lock" : "unlock");
    lc.setAttribute("aria-pressed", this.lockCorners);
    lc.title = this.lockCorners ? "Corners locked" : "Lock corners (drag corner handles to reshape)";
    lc.setAttribute("aria-label", lc.title);
    lp.innerHTML = icon(this.lockPos ? "pin" : "pinOff");
    lp.setAttribute("aria-pressed", this.lockPos);
    lp.title = this.lockPos
      ? "Position locked: colours from elsewhere show where they sit on the wheel"
      : "Lock position (shape stops turning)";
    lp.setAttribute("aria-label", lp.title);
    const shape = this.host.querySelector(".mx-shape"),
      over = this.host.querySelector(".mx-over");
    shape.style.transform = over.style.transform = `rotate(${this.tri.phi}deg)`;
    shape.style.clipPath = clip;
    const rk = this.host.querySelector(".mx-rk");
    rk.style.left = 50 + 50 * rm * Math.sin(f) + "%";
    rk.style.top = 50 - 50 * rm * Math.cos(f) + "%";
    const mk = this.host.querySelector(".mx-mark");
    mk.style.left = 50 + 50 * this.tri.x + "%";
    mk.style.top = 50 + 50 * this.tri.y + "%";
    mk.classList.toggle("free", !!this.tri.free);
    mk.title = this.tri.free ? "Selected color (set outside the mixer)" : "";
    this.field.setAttribute("aria-valuenow", String(Math.round(Math.hypot(this.tri.x, this.tri.y) * 100)));
    this.field.setAttribute("aria-valuetext", `Hue ${Math.round(this.tri.phi)}°, ${this.shape}, ${this.mode} mix`);
    this.host.querySelectorAll("[data-shape]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.shape === this.shape));
    this.host.querySelectorAll("[data-mix]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.mix === this.mode));
    const cur = hexToRel(sel, this.tri.phi);
    const lin = this.host.querySelector(".mx-l"),
      bar = lin.parentElement.querySelector(".bar"),
      knob = lin.parentElement.querySelector(".knob");
    bar.style.background =
      "linear-gradient(90deg, " + Array.from({ length: 11 }, (_, j) => relToHex(cur.h, cur.s, warpVal(j / 10, k))).join(", ") + ")";
    const pos = warpPos(this.L, k);
    knob.style.left = pos * 100 + "%";
    if (this.p.shadowRoot.activeElement !== lin) lin.value = Math.round(pos * 1000);
    lin.parentElement.parentElement.querySelector(".mono").textContent = Math.round(this.L * 100) + "%";
    this.image();
  }
}

PicaPicaPicker.registerMixer({
  label: "Mixer",
  title: "Mixer — shapes inside a hue ring (experimental)",
  mount: (picker, host) => new Mixer(picker, host),
});

export { Mixer };
