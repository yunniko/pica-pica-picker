// Swatch marks ("in use", "chosen") keyed by palette and id (D010). An entry is a bare id, which marks
// that id in every palette, or `{ id, paletteId }`, which marks one swatch.

/** @typedef {string | { id: string, paletteId?: string | null }} MarkEntry */
/** @typedef {{ id: string, paletteId: string }} MarkedSwatch */

/**
 * @param {string} paletteId
 * @param {string} id
 */
const pairKey = (paletteId, id) => paletteId + "\u0000" + id;

export class Marks {
  /** @type {MarkEntry[]} */
  #list = [];
  /** @type {Set<string>} */
  #ids = new Set();
  /** @type {Set<string>} */
  #pairs = new Set();

  /**
   * Replace every entry. Anything that is neither a string nor an object with an id is skipped.
   * @param {unknown} v
   */
  assign(v) {
    this.#list = [];
    this.#ids.clear();
    this.#pairs.clear();
    for (const e of Array.isArray(v) ? v : []) this.#add(e);
  }

  /**
   * @param {unknown} e
   * @returns {void}
   */
  #add(e) {
    if (typeof e === "string" || typeof e === "number") {
      const id = String(e);
      if (this.#ids.has(id)) return;
      this.#ids.add(id);
      this.#list.push(id);
    } else if (e && typeof e === "object" && /** @type {{ id?: unknown }} */ (e).id != null) {
      const o = /** @type {{ id: unknown, paletteId?: unknown }} */ (e);
      if (o.paletteId == null) {
        this.#add(String(o.id));
        return;
      }
      const id = String(o.id),
        paletteId = String(o.paletteId),
        k = pairKey(paletteId, id);
      if (this.#pairs.has(k)) return;
      this.#pairs.add(k);
      this.#list.push({ id, paletteId });
    }
  }

  /** @param {MarkedSwatch} sw */
  has(sw) {
    return this.#ids.has(sw.id) || this.#pairs.has(pairKey(sw.paletteId, sw.id));
  }

  /**
   * Turn one swatch's mark on or off. Off also removes a bare-id entry that marked it.
   * @param {MarkedSwatch} sw
   * @returns {boolean} whether it is now marked
   */
  toggle(sw) {
    if (!this.has(sw)) {
      this.#add({ id: sw.id, paletteId: sw.paletteId });
      return true;
    }
    const k = pairKey(sw.paletteId, sw.id);
    this.#ids.delete(sw.id);
    this.#pairs.delete(k);
    this.#list = this.#list.filter((e) => (typeof e === "string" ? e !== sw.id : !(e.id === sw.id && e.paletteId === sw.paletteId)));
    return false;
  }

  /** @returns {MarkEntry[]} copies of the entries, in the order they were added */
  list() {
    return this.#list.map((e) => (typeof e === "string" ? e : { ...e }));
  }
}
