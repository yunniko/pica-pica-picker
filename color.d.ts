// Types for "pica-pica-picker/color": the colour conversions the picker uses, with no DOM dependency.

export declare function normalizeHex(input: string): string | null;
export declare function hexToRgb(hex: string): [number, number, number];
/** [r, g, b] in 0–255 (clamped, rounded; non-numbers read as 0) → "#RRGGBB". Throws a TypeError unless given three channels. */
export declare function rgbToHex(rgb: readonly number[]): string;
export declare function hexToHsv(hex: string): { h: number; s: number; v: number };
export declare function hsvToHex(hsv: { h: number; s: number; v: number }): string;
export declare function hexToOklab(hex: string): { L: number; a: number; b: number };
export declare function hexToOklch(hex: string): { L: number; C: number; h: number };
export declare function oklabDistance2(p: { L: number; a: number; b: number }, q: { L: number; a: number; b: number }): number;
export declare function compareColors(
  current: string,
  next: string
): { lightness: number; saturation: number | null; currentIsGrey: boolean; nextIsGrey: boolean };
export declare function hexToLab(hex: string): [number, number, number];
export declare function labToRgb(L: number, a: number, b: number): [number, number, number];
export declare function isInGamut(rgb: number[]): boolean;
export declare function hexToCmyk(hex: string): [number, number, number, number];
export declare function cmykToRgb(c: number, m: number, y: number, k: number): [number, number, number];
/** OKLab (L 0–1) to RGB 0–255, unrounded and unclamped: values outside 0–255 mean out of gamut. */
export declare function oklabToRgb(L: number, a: number, b: number): [number, number, number];
/** Largest OKLab chroma sRGB holds at lightness L (0–1) and hue h (degrees), from the analytic gamut cusp. */
export declare function maxChroma(L: number, h: number): number;
export declare function hexToOkhsl(hex: string, prevHue?: number): [number, number, number];
export declare function okhslToRgb(h: number, s: number, l: number): [number, number, number];
