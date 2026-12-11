// Pointer drags that leave page scrolling to the browser on touch screens (D021). A mouse or pen drags at
// once. A touch changes nothing until it is a tap, a sideways move, or a press held still for HOLD_MS:
// a vertical swipe belongs to the browser (the surfaces are `touch-action: pan-y`), which scrolls the
// page and cancels the pointer. Once a touch drags, the page stays put until the finger lifts.
import { clamp } from "./util.js";

/** How long a touch must stay still before it drags in any direction, in ms. */
const HOLD_MS = 350;
/** How far, in CSS px, a touch may wander and still be a press held still or a tap. */
const SLOP = 8;
/** Half a native range thumb, in CSS px: a visible native range keeps its thumb's centre this far in. */
const THUMB_HALF = 8;

/**
 * @typedef {object} DragHandlers
 * @property {(el: HTMLElement, e: PointerEvent) => boolean | void} start the drag begins at `e` on `el`; false refuses it
 * @property {(e: PointerEvent) => void} move
 * @property {(e: PointerEvent) => void} end `e.type` is "pointerup" for a release; any other type is a cancel
 * @property {(fn: () => void) => void} [frame] batches moves (the picker's frame queue). A release applies
 *   the last move before `end`; after a cancel the queued move does nothing.
 */

/**
 * Listen on `root` for drags on the surfaces `find` returns. One pointer drags at a time; a second
 * finger or pen is ignored until it ends. The listeners live as long as `root`.
 * @param {HTMLElement | ShadowRoot} root
 * @param {(e: PointerEvent) => HTMLElement | null} find the surface a press lands on, or null
 * @param {DragHandlers} h
 */
export function pointerDrag(root, find, h) {
  /** @type {PointerEvent | null} the press being followed */
  let down = null;
  /** @type {HTMLElement | null} */
  let el = null;
  /** @type {PointerEvent | null} */
  let last = null;
  let dragging = false,
    timer = 0;
  const step = () => dragging && last && h.move(last);
  /** @param {PointerEvent} e */
  const moved = (e) => {
    last = e;
    if (h.frame) h.frame(step);
    else step();
  };
  /** @param {PointerEvent} e */
  const begin = (e) => {
    clearTimeout(timer);
    dragging = !!el && el.isConnected && h.start(el, e) !== false;
    if (!dragging) down = null;
    else
      try {
        /** @type {HTMLElement} */ (el).setPointerCapture(e.pointerId);
      } catch {
        /* the pointer is already gone */
      }
    return dragging;
  };
  /**
   * @param {string} types
   * @param {(e: PointerEvent) => void} fn
   */
  const on = (types, fn) => {
    for (const t of types.split(" ")) root.addEventListener(t, (e) => fn(/** @type {PointerEvent} */ (e)));
  };

  on("pointerdown", (e) => {
    if (down || !(el = find(e))) return;
    down = e;
    if (e.pointerType === "touch") timer = window.setTimeout(begin, HOLD_MS, e);
    else {
      e.preventDefault();
      begin(e);
    }
  });
  on("pointermove", (e) => {
    if (!down || e.pointerId !== down.pointerId) return;
    if (dragging) return moved(e);
    const dx = Math.abs(e.clientX - down.clientX),
      dy = Math.abs(e.clientY - down.clientY);
    // sideways: the browser left it to us; vertical: a scroll the browser is taking
    if (dx > SLOP && dx > dy) {
      if (begin(down)) moved(e);
    } else if (dy > SLOP) {
      clearTimeout(timer);
      down = null;
    }
  });
  on("pointerup pointercancel lostpointercapture", (e) => {
    if (!down || e.pointerId !== down.pointerId) return;
    clearTimeout(timer);
    // the second case is a tap
    if (dragging || (e.type === "pointerup" && begin(e))) {
      if (e.type === "pointerup") step();
      last = null;
      h.end(e);
    }
    down = el = null;
    dragging = false;
  });
  // A touch that drags keeps the page still (pan-y would let a vertical move scroll it), and a press
  // held long enough to drag opens no context menu.
  for (const t of ["touchmove", "contextmenu"])
    root.addEventListener(
      t,
      (e) => {
        if (dragging) e.preventDefault();
      },
      { passive: false }
    );
}

/**
 * Drive range inputs by pointer through pointerDrag, so that a touch scroll over one leaves it alone.
 * The inputs take no pointer events themselves (CSS); keys and assistive technology still use them.
 * Each step fires the input's own "input" event and a release that moved it fires "change", as a native
 * drag does, so the inputs' listeners need not know.
 * @param {HTMLElement | ShadowRoot} root
 * @param {string} sel a box holding one range input: a `.track` (whose knob spans it edge to edge) or a
 *   wrapper around a visible native range
 */
export function rangeDrag(root, sel) {
  /** @type {HTMLInputElement | null} */
  let input = null;
  let from = "",
    inset = 0;
  /** @param {string} type */
  const fire = (type) => input && input.dispatchEvent(new Event(type, { bubbles: true }));
  /** @param {PointerEvent} e */
  const at = (e) => {
    if (!input) return;
    const r = input.getBoundingClientRect(),
      lo = +input.min,
      hi = +input.max || 100,
      step = +input.step || 1,
      was = input.value;
    input.value = String(
      lo + Math.round((clamp((e.clientX - r.left - inset) / Math.max(1, r.width - 2 * inset), 0, 1) * (hi - lo)) / step) * step
    );
    if (input.value !== was) fire("input");
  };
  pointerDrag(root, (e) => (e.target instanceof Element ? /** @type {HTMLElement | null} */ (e.target.closest(sel)) : null), {
    start(box, e) {
      input = box.querySelector("input[type=range]");
      if (!input || input.disabled) return false;
      inset = box.classList.contains("track") ? 0 : THUMB_HALF;
      input.focus({ preventScroll: true });
      from = input.value;
      at(e);
    },
    move: at,
    end() {
      if (input && input.value !== from) fire("change");
      input = null;
    },
  });
}
