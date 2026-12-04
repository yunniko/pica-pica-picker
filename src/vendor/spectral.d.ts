// Hand-written declaration for the vendored `spectral.js` (v3.0.0), covering only the API this package uses.
// Keep it in step with the file next to it; do not generate it.

/** A colour in the spectral (Kubelka–Munk) model. */
export class Color {
  /** @param sRGB a hex string such as "#RRGGBB", or an [r, g, b] array of 0–255 */
  constructor(sRGB: string | number[]);
  /** OKLab [L, a, b] of the colour. */
  readonly OKLab: [number, number, number];
  /** Weight of this colour in `mix`; defaults to 1 and is writable. */
  tintingStrength: number;
  /** Relative luminance (Y), never below Number.EPSILON. */
  readonly luminance: number;
}

/** Mix colours given as [colour, weight] pairs. */
export function mix(...parts: [Color, number][]): Color;

declare const spectral: { Color: typeof Color; mix: typeof mix };
export default spectral;
