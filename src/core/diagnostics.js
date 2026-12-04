// Console warnings for input the picker repairs or ignores. One prefix, so they are easy to filter.

/** @param {string} msg */
export function warn(msg) {
  if (typeof console !== "undefined") console.warn("<pica-pica-picker> " + msg);
}

/** Messages already given, so a mistake repeated on every render warns once (D016). */
const SEEN = new Set();

/**
 * Warn once per distinct message.
 * @param {string} key what the mistake is about (an option name, "current", …)
 * @param {string} msg
 */
export function warnOnce(key, msg) {
  const k = key + "\u0000" + msg;
  if (SEEN.has(k)) return;
  if (SEEN.size >= 500) SEEN.clear(); // a host feeding a new bad value every frame must not grow this without end
  SEEN.add(k);
  warn(msg);
}
