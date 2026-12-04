// An element's option values: set as a property, else read from its attribute, else the default.
import { OPTIONS, parseAttribute, coerceProperty } from "../core/options.js";

export class OptionStore {
  /** @type {Record<string, unknown>} */
  #set = {};
  /** The last attribute text parsed per option, so list and JSON attributes are parsed once per change. @type {Map<string, { raw: string, v: unknown }>} */
  #parsed = new Map();

  /** @param {HTMLElement} el */
  constructor(el) {
    this.el = el;
  }

  /**
   * @param {string} name an OPTIONS key
   * @returns {any}
   */
  get(name) {
    const [attr, type, def] = OPTIONS[name];
    if (Object.prototype.hasOwnProperty.call(this.#set, name)) return this.#set[name];
    const raw = this.el.getAttribute(attr);
    if (raw == null) return def;
    const memo = this.#parsed.get(name);
    if (memo && memo.raw === raw) return memo.v;
    const v = parseAttribute(type, raw, def);
    this.#parsed.set(name, { raw, v });
    return v;
  }

  /**
   * Store a property value; undefined falls back to the attribute. Returns false when nothing is stored
   * because the option reflects to its attribute instead (`touch` and `theme`, which the CSS keys off).
   * @param {string} name
   * @param {unknown} v
   */
  set(name, v) {
    v = coerceProperty(name, v);
    if (name === "touch") {
      this.el.toggleAttribute("touch", !!v);
      return false;
    }
    if (name === "theme") {
      if (v == null) this.el.removeAttribute("theme");
      else this.el.setAttribute("theme", String(v));
      return false;
    }
    this.quiet(name, v);
    return true;
  }

  /**
   * Store without coercion or side effects: the Mixer remembers its own controls this way.
   * @param {string} name
   * @param {unknown} v
   */
  quiet(name, v) {
    if (v === undefined) delete this.#set[name];
    else this.#set[name] = v;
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
