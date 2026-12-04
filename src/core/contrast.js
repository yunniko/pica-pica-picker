// WCAG 2 contrast between two sRGB colours, and the text colour that reads on a given background.
import { hexToRgb } from "../color.js";

/**
 * Relative luminance (WCAG 2) of "#RRGGBB".
 * @param {string} hex
 */
export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Contrast ratio, 1–21.
 * @param {string} a
 * @param {string} b
 */
export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Of a dark and a light text colour, the one with more contrast on `bg`.
 * @param {string} bg
 * @param {string} dark
 * @param {string} light
 */
export const textOn = (bg, dark, light) => (contrast(bg, dark) >= contrast(bg, light) ? dark : light);
