// The Mixer's pointer and keyboard input: dragging the ring, a corner or the point; arrows on the field
// and on each corner handle; the shape, lock and mix buttons; the lightness slider.
import { moveCorner, verts, polyWeights } from "./geometry.js";
import { hexToRel, relToHex, warpVal } from "./gamut.js";
import { wrapDeg } from "../util.js";
import { hit } from "../view/html.js";

/** @typedef {import("./panel.js").Mixer} Mixer */
/** @typedef {import("./geometry.js").Corner} Corner */

/** @type {Record<string, [number, number]>} */
const ARROW = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/**
 * A screen-space offset on the unit disc, turned into the shape's own (rotated) frame.
 * @param {number} phi rotation in degrees
 * @param {number} dx
 * @param {number} dy
 */
function toLocal(phi, dx, dy) {
  const ph = (Math.PI / 180) * phi,
    cs = Math.cos(ph),
    sn = Math.sin(ph);
  return { lx: dx * cs + dy * sn, ly: -dx * sn + dy * cs };
}

/**
 * Move corner `i` to a point in the shape's frame; the marker keeps its weights.
 * @param {Mixer} mx
 * @param {number} i
 * @param {number} lx
 * @param {number} ly
 */
function setCorner(mx, i, lx, ly) {
  mx.corners = moveCorner(/** @type {Corner[]} */ (mx.cornersOf()), i, lx, ly, 0.06);
  const c = polyWeights(mx.tri.x, mx.tri.y, mx.corners);
  mx.tri = { phi: mx.tri.phi, x: c.x, y: c.y };
  mx.picker.panelState.corners = { shape: mx.shape, corners: mx.corners };
  mx.picker.emit("cornerschange", { corners: mx.corners.map((k) => ({ ...k })) });
}

/**
 * Attach the Mixer's listeners to its own elements (built once per mount).
 * @param {Mixer} mx
 */
export function wireMixer(mx) {
  const f = /** @type {HTMLElement} */ (mx.field),
    picker = mx.picker;
  /** @type {string | null} */
  let drag = null;
  /** @type {PointerEvent | null} */
  let last = null;
  /** @param {PointerEvent} e */
  const local = (e) => {
    const r = f.getBoundingClientRect(),
      g = mx.geom(),
      dx = e.clientX - (r.left + r.width / 2),
      dy = e.clientY - (r.top + r.height / 2),
      l = toLocal(mx.tri.phi, dx, dy);
    return { dx, dy, g, lx: l.lx / g.R, ly: l.ly / g.R };
  };
  /** @param {PointerEvent} e */
  const target = (e) => {
    const { dx, dy, g } = local(e),
      corners = mx.cornersOf();
    if (corners && !mx.lockCorners) {
      const ph = (Math.PI / 180) * mx.tri.phi,
        cs = Math.cos(ph),
        sn = Math.sin(ph),
        hitR = picker.option("touch") ? 22 : 10;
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
    if (Math.hypot(dx, dy) > g.R + 1) return mx.lockPos ? null : "ring";
    return "shape";
  };
  /** @param {PointerEvent} e */
  const apply = (e) => {
    const { dx, dy, lx, ly } = local(e),
      corners = mx.cornersOf();
    if (drag === "ring") {
      let a = (Math.atan2(dx, -dy) * 180) / Math.PI;
      if (a < 0) a += 360;
      const c = polyWeights(mx.tri.x, mx.tri.y, corners);
      mx.tri = { phi: a, x: c.x, y: c.y };
    } else if (/** @type {string} */ (drag).startsWith("corner:")) setCorner(mx, Number(/** @type {string} */ (drag).slice(7)), lx, ly);
    else {
      const c = polyWeights(lx, ly, corners);
      mx.tri = { phi: mx.tri.phi, x: c.x, y: c.y };
    }
    mx.pick(true);
  };
  /** @type {number | null} */
  let pid = null; // one pointer drives a drag; a second finger or pen is ignored until it ends
  f.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (drag) return;
    f.focus();
    drag = target(e);
    if (!drag) return;
    pid = e.pointerId;
    last = null;
    mx.dragging = true;
    try {
      f.setPointerCapture(e.pointerId);
    } catch {
      /* the pointer is already gone */
    }
    apply(e);
  });
  f.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== pid) return;
    last = e;
    // through the picker's frame queue, which its disconnectedCallback clears
    picker.frame("mixerField", () => {
      if (last && drag) apply(last);
    });
  });
  /** @param {PointerEvent} [e] */
  const end = (e) => {
    if (!drag || (e && e.pointerId !== pid)) return;
    // A release applies the last move first; a cancel drops it (the queued frame sees drag === null).
    if (e && e.type === "pointerup") picker.flush();
    drag = null;
    pid = null;
    last = null;
    mx.dragging = false;
    mx.image(); // back to full resolution
    picker.endDrag();
  };
  f.addEventListener("pointerup", end);
  f.addEventListener("pointercancel", end);
  f.addEventListener("lostpointercapture", end);

  // Only a key that moved something ends a step; Tab arriving from elsewhere must not commit.
  let keyMoved = false;
  f.addEventListener("keydown", (e) => {
    const t = /** @type {HTMLElement} */ (e.target),
      st = e.shiftKey ? 0.1 : 0.02,
      arrow = ARROW[e.key];
    if (t.classList.contains("mx-h")) {
      // a corner handle: arrows move that corner across the screen
      if (!arrow) return;
      const i = Number(t.dataset.i),
        [vx, vy] = verts([/** @type {Corner[]} */ (mx.cornersOf())[i]])[0],
        l = toLocal(mx.tri.phi, arrow[0] * st, arrow[1] * st);
      e.preventDefault();
      keyMoved = true;
      setCorner(mx, i, vx + l.lx, vy + l.ly);
      mx.pick(true);
      return;
    }
    if (t !== f) return;
    let { x, y, phi } = mx.tri;
    if (arrow) {
      x += arrow[0] * st;
      y += arrow[1] * st;
    } else if (e.key === "PageUp") phi = wrapDeg(phi + (e.shiftKey ? 30 : 5));
    else if (e.key === "PageDown") phi = wrapDeg(phi - (e.shiftKey ? 30 : 5));
    else return;
    e.preventDefault();
    keyMoved = true;
    if (mx.lockPos) phi = mx.tri.phi;
    const c = polyWeights(x, y, mx.cornersOf());
    mx.tri = { phi, x: c.x, y: c.y };
    mx.pick(true);
  });
  f.addEventListener("keyup", () => {
    if (keyMoved) {
      keyMoved = false;
      picker.endDrag();
    }
  });

  // Shape, lock and mix buttons change how the Mixer shows colours, never which colour is selected (D014).
  mx.host.addEventListener("click", (e) => {
    const b = hit(e, ".mx-shp");
    if (!b) return;
    if (b.dataset.shape) {
      // picking the active shape again resets dragged corners to the regular shape
      const changed = mx.shape !== b.dataset.shape;
      mx.shape = b.dataset.shape;
      mx.corners = null;
      picker.panelState.corners = null;
      picker.setOption("shape", mx.shape);
      if (changed) picker.emit("shapechange", { shape: mx.shape });
    } else if (b.dataset.lock) {
      if (b.dataset.lock === "corners") mx.lockCorners = !mx.lockCorners;
      else mx.lockPos = !mx.lockPos;
      picker.setOption("lockCorners", mx.lockCorners);
      picker.setOption("lockPosition", mx.lockPos);
      picker.emit("lockchange", { lockCorners: mx.lockCorners, lockPosition: mx.lockPos });
      picker.update();
      return;
    } else if (b.dataset.mix) {
      mx.mode = b.dataset.mix;
      picker.setOption("mixMode", mx.mode);
      picker.emit("mixchange", { mode: mx.mode });
    } else return;
    mx.syncFrom(picker.selection()); // the marker moves to where the selected colour sits in the new view
    picker.update();
  });

  const lin = /** @type {HTMLInputElement} */ (mx.host.querySelector(".mx-l"));
  /** @type {{ h: number, s: number, from?: string } | null} */
  let lhs = null;
  lin.addEventListener("input", () =>
    picker.frame("mxL", () => {
      // Keep hue and saturation from the start of the drag: re-reading them from the rounded hex each step
      // drifts, and at L = 0 or 1 (pure black or white) loses them for good.
      const sel = picker.selection();
      if (!lhs || lhs.from !== sel) {
        const r = hexToRel(sel, mx.tri.phi);
        lhs = { h: r.h, s: r.s };
      }
      const l = warpVal(Number(lin.value) / 1000, mx.k());
      mx.L = l;
      mx.last = relToHex(lhs.h, lhs.s, l);
      lhs.from = mx.last;
      picker.select(mx.last, true);
    })
  );
  lin.addEventListener("change", () => {
    picker.flush();
    picker.endDrag();
  });
}
