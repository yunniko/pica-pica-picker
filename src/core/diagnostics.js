// Console warnings for input the picker repairs or ignores. One prefix, so they are easy to filter.

/** @param {string} msg */
export function warn(msg) {
  if (typeof console !== "undefined") console.warn("<pica-pica-picker> " + msg);
}
