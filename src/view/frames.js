// The one place animation frames are requested. Input that arrives for every pointer move is applied
// once per frame (latest value per key); a release flushes first, and a disconnect cancels.

export class Frames {
  constructor() {
    /** @type {Record<string, () => void>} */
    this.queue = {};
    this.raf = 0;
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
    if (this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
    this.queue = {};
  }
}
