// An element's option values (D010): one live value per option. An attribute and its property write the
// same store and the last write wins; removing the attribute or assigning undefined restores the default.
// Nothing is reflected back to the host.
import { OPTIONS, parseAttribute, coerceProperty } from "../core/options.js";

/**
 * Structural equality for option values: primitives, arrays and plain objects; functions by identity.
 * @param {unknown} a
 * @param {unknown} b
 * @returns {boolean}
 */
function same(a, b) {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a),
    kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  const ra = /** @type {Record<string, unknown>} */ (a),
    rb = /** @type {Record<string, unknown>} */ (b);
  return ka.every((k) => Object.prototype.hasOwnProperty.call(rb, k) && same(ra[k], rb[k]));
}

export class OptionStore {
  /** @type {Record<string, unknown>} */
  #live = {};

  /**
   * @param {string} name an OPTIONS key
   * @returns {any}
   */
  get(name) {
    return Object.prototype.hasOwnProperty.call(this.#live, name) ? this.#live[name] : OPTIONS[name][2];
  }

  /**
   * Write an attribute's text (null when it was removed). Returns whether the live value changed.
   * @param {string} name
   * @param {string | null} raw
   */
  fromAttribute(name, raw) {
    const [, type, def] = OPTIONS[name];
    return this.#put(name, raw == null ? undefined : parseAttribute(type, raw, def));
  }

  /**
   * Write a property value. Returns whether the live value changed.
   * @param {string} name
   * @param {unknown} v
   */
  fromProperty(name, v) {
    return this.#put(name, coerceProperty(name, v));
  }

  /**
   * @param {string} name
   * @param {unknown} v undefined restores the default
   */
  #put(name, v) {
    const old = this.get(name);
    if (v === undefined) delete this.#live[name];
    else this.#live[name] = v;
    return !same(old, this.get(name));
  }
}

/**
 * One accessor per option on the element's prototype, unless the class defines its own.
 * @param {object} proto
 */
export function defineOptionAccessors(proto) {
  for (const name of Object.keys(OPTIONS)) {
    if (Object.prototype.hasOwnProperty.call(proto, name)) continue;
    Object.defineProperty(proto, name, {
      configurable: true,
      /** @this {{ _opts: OptionStore }} */
      get() {
        return this._opts.get(name);
      },
      /** @this {{ _setOpt(name: string, v: unknown): void }} @param {unknown} v */
      set(v) {
        this._setOpt(name, v);
      },
    });
  }
}
