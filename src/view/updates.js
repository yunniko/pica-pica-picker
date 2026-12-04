// Batched DOM updates (D010): state changes from the public API apply at once, and the DOM catches up
// once, in a microtask, however many properties a framework set in one go. `complete` resolves after it.

/** @typedef {{ render: boolean, update: boolean, scroll: boolean }} Job */

export class Updates {
  #job = { render: false, update: false, scroll: false };
  #queued = false;
  /** @type {Promise<void> | null} made only when someone waits for the queued batch */
  #done = null;
  /** @type {(() => void) | null} */
  #resolve = null;

  /** @param {(job: Job) => void} run */
  constructor(run) {
    this.run = run;
  }

  /** @param {keyof Job} kind */
  schedule(kind) {
    this.#job[kind] = true;
    if (this.#queued) return;
    this.#queued = true;
    queueMicrotask(() => this.flush());
  }

  /** Run what is queued now (a disconnect or a test may not wait for the microtask). */
  flush() {
    if (!this.#queued) return;
    this.#queued = false;
    const job = this.#job,
      resolve = this.#resolve;
    this.#job = { render: false, update: false, scroll: false };
    this.#done = this.#resolve = null;
    try {
      this.run(job);
    } finally {
      resolve?.();
    }
  }

  /** Resolves once the DOM shows every change made before it was read. */
  get complete() {
    if (!this.#queued) return Promise.resolve();
    return (this.#done ??= new Promise((r) => (this.#resolve = r)));
  }
}
