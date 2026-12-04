// An element's option values: set as a property, else read from its attribute, else the default.
import { OPTIONS, parseAttribute, coerceProperty } from "../core/options.js";

export class OptionStore {
  /** @type {Record<string, unknown>} */
  #set = {};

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
    return raw == null ? def : parseAttribute(type, raw, def);
  }

  /**
   * Store a property value; undefined falls back to the attribute. Returns false when nothing is stored
   * because the option reflects to its attribute instead (`touch`, which CSS sizes key off).
   * @param {string} name
   * @param {unknown} v
   */
  set(name, v) {
    v = coerceProperty(name, v);
    if (name === "touch") {
      this.el.toggleAttribute("touch", !!v);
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
