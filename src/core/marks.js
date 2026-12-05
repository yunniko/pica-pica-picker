// Swatch marks ("in use", "chosen") keyed by palette and id (D010). An entry is a bare id, which marks
// that id in every palette, or `{ id, paletteId }`, which marks one swatch.

/** @typedef {string | { id: string, paletteId?: string | null }} MarkEntry */
/** @typedef {{ id: string, paletteId: string }} MarkedSwatch */

// One map holds both kinds of entry; the first character of the key tells them apart.
/** @param {string} id */
const idKey = (id) => "\u0001" + id;
/**
 * @param {string} paletteId
 * @param {string} id
 */
const pairKey = (paletteId, id) => "\u0002" + paletteId + "\u0000" + id;

export class Marks {
  /** @type {Map<string, MarkEntry>} every entry, in the order it was added */
  #entries = new Map();
  /** how many entries name a palette; while none does, `has` needs one lookup */
  #pairs = 0;

  /**
   * Replace every entry. Anything that is neither a string nor an object with an id is skipped.
   * @param {unknown} v
   */
  assign(v) {
    this.#entries.clear();
    this.#pairs = 0;
    for (const e of Array.isArray(v) ? v : []) this.#add(e);
  }

  /** @param {unknown} e */
  #add(e) {
    /** @type {unknown} */
    let id, paletteId;
    if (typeof e === "string" || typeof e === "number") id = e;
    else if (e && typeof e === "object") ({ id, paletteId } = /** @type {{ id?: unknown, paletteId?: unknown }} */ (e));
    if (id == null) return;
    const sid = String(id);
    if (paletteId == null) {
      if (!this.#entries.has(idKey(sid))) this.#entries.set(idKey(sid), sid);
      return;
    }
    const k = pairKey(String(paletteId), sid);
    if (this.#entries.has(k)) return;
    this.#entries.set(k, { id: sid, paletteId: String(paletteId) });
    this.#pairs++;
  }

  /** @param {MarkedSwatch} sw */
  has(sw) {
    return this.#entries.has(idKey(sw.id)) || (this.#pairs > 0 && this.#entries.has(pairKey(sw.paletteId, sw.id)));
  }

  /**
   * Turn one swatch's mark on or off. When a bare id marked it, off turns that id into one entry for each
   * other palette in `sharing`, so only this swatch loses its mark.
   * @param {MarkedSwatch} sw
   * @param {string[]} [sharing] the ids of the palettes that have a swatch with this id
   * @returns {boolean} whether it is now marked
   */
  toggle(sw, sharing = []) {
    if (!this.has(sw)) {
      this.#add({ id: sw.id, paletteId: sw.paletteId });
      return true;
    }
    if (this.#entries.delete(idKey(sw.id))) for (const p of sharing) if (p !== sw.paletteId) this.#add({ id: sw.id, paletteId: p });
    if (this.#entries.delete(pairKey(sw.paletteId, sw.id))) this.#pairs--;
    return false;
  }

  /** @returns {MarkEntry[]} copies of the entries, in the order they were added */
  list() {
    return [...this.#entries.values()].map((e) => (typeof e === "string" ? e : { ...e }));
  }
}
