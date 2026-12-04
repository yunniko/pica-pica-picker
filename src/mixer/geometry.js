// Mixer geometry: shapes, their corners on the unit disc, and the weights a point inside gives them.
import { clamp } from "../util.js";

/** Corner count per shape; 0 is the circle. @type {Record<string, number>} */
export const SHAPES = { triangle: 3, square: 4, pentagon: 5, hexagon: 6, circle: 0 };

/** @typedef {{ a: number, r: number }} Corner angle offset in degrees (clockwise from top) and radius 0–1 */
/** @typedef {number[]} Point [x, y] on the unit disc */

/* ---------- geometry ---------- */
// Move corner i toward (lx, ly). The corner may go anywhere in the disc, through the centre too,
// as long as the outline stays a simple (non-self-crossing) polygon with a little room between parts.
// If the target is not allowed, it stops at the last allowed point on the way, so it never jumps.
/**
 * @param {Corner[]} corners
 * @param {number} i
 * @param {number} lx
 * @param {number} ly
 * @param {number} GAP
 * @returns {Corner[]}
 */
export function moveCorner(corners, i, lx, ly, GAP) {
  /** @param {Corner} c */
  const toXY = (c) => [c.r * Math.sin((c.a * Math.PI) / 180), -c.r * Math.cos((c.a * Math.PI) / 180)];
  const V = corners.map(toXY),
    n = V.length;
  /** @param {Point} p @param {Point} a @param {Point} b */
  const seg = (p, a, b) => {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]);
  };
  /** @param {Point} a @param {Point} b @param {Point} c */
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  /** @param {Point} a @param {Point} b @param {Point} c @param {Point} d */
  const hits = (a, b, c, d) => cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
  /** @param {Point[]} W */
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
    at = (/** @type {number} */ t) => {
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
  return corners.map((c, j) => (j === i ? { a, r: clamp(rr, 0.001, 1) } : c));
}
// corners: [{ a, r }] — angle offset from the rotation (deg, clockwise from top) and radius 0–1. null = circle.
/** @param {number} N @returns {Corner[]} */
export const regularCorners = (N) => Array.from({ length: N }, (_, i) => ({ a: (i * 360) / N, r: 1 }));
/** @param {Corner[]} corners @returns {Point[]} */
export const verts = (corners) => corners.map((c) => [c.r * Math.sin((c.a * Math.PI) / 180), -c.r * Math.cos((c.a * Math.PI) / 180)]);
/** @param {number} x @param {number} y @param {Point[]} V */
export function inPoly(x, y, V) {
  let inside = false;
  for (let i = 0, j = V.length - 1; i < V.length; j = i++) {
    const [xi, yi] = V[i],
      [xj, yj] = V[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/**
 * @param {number} x @param {number} y @param {Point[]} V
 * @returns {[number, number, boolean]}
 */
function clampPoly(x, y, V) {
  if (inPoly(x, y, V)) return [x, y, true];
  /** @type {[number, number, boolean] | null} */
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
  return /** @type {[number, number, boolean]} */ (best);
}
// mean value coordinates (Floater): smooth for any simple polygon; = barycentric for the triangle
/** @param {number} x @param {number} y @param {Point[]} V @returns {number[]} */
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
/**
 * Weights of a point inside the shape: per-corner `w` for a polygon, or polar `r` / `ang` for the circle (corners null).
 * @param {number} x @param {number} y @param {Corner[] | null} corners
 * @returns {{ x: number, y: number, inside: boolean, w?: number[], r?: number, ang?: number }}
 */
export function polyWeights(x, y, corners) {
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
