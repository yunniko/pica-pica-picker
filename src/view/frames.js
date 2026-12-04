// The one place animation frames are requested. Input that arrives for every pointer move is applied
// once per frame (latest value per key); a release flushes first, and a disconnect cancels. Debounced
// timers (`later`) are cancelled with them.

export class Frames {
  constructor() {
    /** @type {Record<string, () => void>} */
    this.queue = {};
    this.raf = 0;
    /** @type {Map<string, ReturnType<typeof setTimeout>>} */
    this.timers = new Map();
  }
  /**
   * Run `fn` after `ms`, restarting the wait if the same key is queued again (a debounce).
   * @param {string} key
   * @param {number} ms
   * @param {() => void} fn
   */
  later(key, ms, fn) {
    clearTimeout(this.timers.get(key));
    this.timers.set(
      key,
      setTimeout(() => {
        this.timers.delete(key);
        fn();
      }, ms)
    );
  }
  /**
   * Run `fn` on the next frame, replacing anything queued under the same key.
   * @param {string} key
   * @param {() => void} fn
   */
  frame(key, fn) {
    this.queue[key] = fn;
    if (!this.raf) this.raf = requestAnimationFrame(() => this.flush());
  }
  /** Run everything queued now. */
  flush() {
    if (this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
    const q = this.queue;
    this.queue = {};
    Object.values(q).forEach((f) => f());
  }
  /** Drop everything queued; nothing runs. */
  cancel() {
    this.timers.forEach((t) => clearTimeout(t));
    this.timers.clear();
    if (this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
    this.queue = {};
  }
}
