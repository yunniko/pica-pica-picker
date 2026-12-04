// Color math for pica-pica-picker. All functions are pure and work on "#RRGGBB" strings.
// Perceptual comparisons use OKLab / OKLCH (Björn Ottosson, 2020).

import { clamp } from "./util.js";

/**
 * Normalise "#abc", "abc", "#aabbcc" → "#AABBCC". Returns null when invalid.
 * @param {unknown} input
 * @returns {string | null}
 */
export function normalizeHex(input) {
  if (typeof input !== "string") return null;
  let h = input.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(h))
    h = h
      .split("")
      .map((c) => c + c)
      .join("");
  return /^[0-9a-f]{6}$/i.test(h) ? "#" + h.toUpperCase() : null;
}

/**
 * "#RRGGBB" or "#RGB" → [r, g, b] in 0–255. Throws a TypeError naming the input when it is not a hex colour.
 * @param {string} hex
 * @returns {number[]}
 */
export function hexToRgb(hex) {
  const n = normalizeHex(hex);
  if (!n) throw new TypeError(`pica-pica-picker: not a hex colour: ${JSON.stringify(hex)}`);
  return [1, 3, 5].map((i) => parseInt(n.slice(i, i + 2), 16));
}

/**
 * [r, g, b] (any range; clamped and rounded, non-numbers read as 0) → "#RRGGBB"
 * @param {number[]} rgb
 * @returns {string}
 * @throws {TypeError} unless given an array of three channels (D016)
 */
export function rgbToHex(rgb) {
  if (!Array.isArray(rgb) || rgb.length !== 3) throw new TypeError(`rgbToHex: expected [r, g, b], got ${JSON.stringify(rgb)}`);
  return (
    "#" +
    rgb
      .map((v) =>
        Math.round(Number.isFinite(v) ? clamp(v, 0, 255) : 0)
          .toString(16)
          .padStart(2, "0")
      )
      .join("")
      .toUpperCase()
  );
}

/** @param {number} x */
const toLinear = (x) => {
  x /= 255;
  return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
};
/** @param {number} x */
const fromLinear = (x) => 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055);

/* ---------- HSV (for the picker field) ---------- */

/** @param {number} r @param {number} g @param {number} b @param {number} mx @param {number} d */
function hueOf(r, g, b, mx, d) {
  if (!d) return 0;
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return h < 0 ? h + 360 : h;
}

/**
 * → { h: 0–360, s: 0–1, v: 0–1 }
 * @param {string} hex
 */
export function hexToHsv(hex) {
  const [r, g, b] = hexToRgb(hex).map((x) => x / 255);
  const mx = Math.max(r, g, b),
    d = mx - Math.min(r, g, b);
  return { h: hueOf(r, g, b, mx, d), s: mx ? d / mx : 0, v: mx };
}

/** @param {{ h: number, s: number, v: number }} hsv */
export function hsvToHex({ h, s, v }) {
  /** @param {number} n */
  const f = (n) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return rgbToHex([5, 3, 1].map((n) => f(n) * 255));
}

/* ---------- OKLab / OKLCH (perceptual) ---------- */

/**
 * → { L: 0–1, a, b }
 * @param {string} hex
 */
export function hexToOklab(hex) {
  const [r, g, b] = hexToRgb(hex).map(toLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

/**
 * → { L: 0–1, C: chroma ≥ 0 (≈0–0.37 in sRGB), h: 0–360 }
 * @param {string} hex
 */
export function hexToOklch(hex) {
  const { L, a, b } = hexToOklab(hex);
  let h = (Math.atan2(b, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { L, C: Math.hypot(a, b), h };
}

/**
 * Squared OKLab distance — perceptual "how different"
 * @param {{ L: number, a: number, b: number }} p
 * @param {{ L: number, a: number, b: number }} q
 */
export function oklabDistance2(p, q) {
  return (p.L - q.L) ** 2 + (p.a - q.a) ** 2 + (p.b - q.b) ** 2;
}

/**
 * Perceptual comparison of `next` against `current`.
 * lightness: difference in OKLCH L, in points on a 0–100 scale (+ = lighter).
 * saturation: relative chroma change in % (+ = more saturated); null when current is grey.
 * @param {string} current
 * @param {string} next
 */
export function compareColors(current, next) {
  const a = hexToOklch(current),
    b = hexToOklch(next);
  return {
    lightness: (b.L - a.L) * 100,
    saturation: a.C < 0.004 ? null : ((b.C - a.C) / a.C) * 100,
    currentIsGrey: a.C < 0.004,
    nextIsGrey: b.C < 0.004,
  };
}

/* ---------- CIELAB (D65) ---------- */

const D65 = [0.95047, 1, 1.08883];
const EPS = 216 / 24389,
  KAPPA = 24389 / 27;

/**
 * → [L 0–100, a, b] rounded
 * @param {string} hex
 */
export function hexToLab(hex) {
  const [r, g, b] = hexToRgb(hex).map(toLinear);
  const X = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / D65[0];
  const Y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
  const Z = (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / D65[2];
  /** @param {number} t */
  const f = (t) => (t > EPS ? Math.cbrt(t) : (KAPPA * t + 16) / 116);
  /** @param {number} v */
  const n = (v) => Math.round(v) || 0;
  return [n(116 * f(Y) - 16), n(500 * (f(X) - f(Y))), n(200 * (f(Y) - f(Z)))];
}

/**
 * CIELAB → unclamped sRGB [0–255…] (values outside 0–255 mean out of gamut)
 * @param {number} L @param {number} a @param {number} b
 */
export function labToRgb(L, a, b) {
  const fy = (L + 16) / 116,
    fx = fy + a / 500,
    fz = fy - b / 200;
  /** @param {number} t */
  const fi = (t) => (t ** 3 > EPS ? t ** 3 : (116 * t - 16) / KAPPA);
  const X = D65[0] * fi(fx),
    Y = L > KAPPA * EPS ? fi(fy) : L / KAPPA,
    Z = D65[2] * fi(fz);
  return [
    3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z,
    -0.969266 * X + 1.8760108 * Y + 0.041556 * Z,
    0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z,
  ].map(fromLinear);
}

/** @param {number[]} rgb */
export const isInGamut = (rgb) => rgb.every((v) => v > -0.5 && v < 255.5);

/* ---------- CMYK (naive device CMYK, no ICC profile) ---------- */

/**
 * → [c, m, y, k] in 0–100
 * @param {string} hex
 * @returns {number[]}
 */
export function hexToCmyk(hex) {
  const [r, g, b] = hexToRgb(hex).map((x) => x / 255);
  const k = 1 - Math.max(r, g, b);
  if (k >= 1) return [0, 0, 0, 100];
  return [r, g, b].map((x) => Math.round(((1 - x - k) / (1 - k)) * 100)).concat(Math.round(k * 100));
}

/** @param {number} c @param {number} m @param {number} y @param {number} k */
export function cmykToRgb(c, m, y, k) {
  return [c, m, y].map((x) => 255 * (1 - x / 100) * (1 - k / 100));
}

/* ---------- Okhsl (Björn Ottosson, MIT — https://bottosson.github.io/posts/colorpicker/) ---------- */

/** @param {number} L @param {number} a @param {number} b */
const okLab2Lin = (L, a, b) => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3,
    m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3,
    s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
};

/**
 * OKLab → sRGB [0–255…], unclamped; an out-of-gamut channel keeps its sign.
 * @param {number} L @param {number} a @param {number} b
 */
export function oklabToRgb(L, a, b) {
  return okLab2Lin(L, a, b).map((x) => Math.sign(x) * fromLinear(Math.abs(x)));
}
const K1 = 0.206,
  K2 = 0.03,
  K3 = (1 + K1) / (1 + K2);
/** @param {number} x */
const toe = (x) => 0.5 * (K3 * x - K1 + Math.sqrt((K3 * x - K1) ** 2 + 4 * K2 * K3 * x));
/** @param {number} x */
const toeInv = (x) => (x * x + K1 * x) / (K3 * (x + K2));

/** @param {number} a @param {number} b */
function maxSaturation(a, b) {
  let k0, k1, k2, k3, k4, wl, wm, ws;
  if (-1.88170328 * a - 0.80936493 * b > 1) {
    k0 = 1.19086277;
    k1 = 1.76576728;
    k2 = 0.59662641;
    k3 = 0.75515197;
    k4 = 0.56771245;
    wl = 4.0767416621;
    wm = -3.3077115913;
    ws = 0.2309699292;
  } else if (1.81444104 * a - 1.19445276 * b > 1) {
    k0 = 0.73956515;
    k1 = -0.45954404;
    k2 = 0.08285427;
    k3 = 0.1254107;
    k4 = 0.14503204;
    wl = -1.2684380046;
    wm = 2.6097574011;
    ws = -0.3413193965;
  } else {
    k0 = 1.35733652;
    k1 = -0.00915799;
    k2 = -1.1513021;
    k3 = -0.50559606;
    k4 = 0.00692167;
    wl = -0.0041960863;
    wm = -0.7034186147;
    ws = 1.707614701;
  }
  const S = k0 + k1 * a + k2 * b + k3 * a * a + k4 * a * b;
  const kl = 0.3963377774 * a + 0.2158037573 * b,
    km = -0.1055613458 * a - 0.0638541728 * b,
    ks = -0.0894841775 * a - 1.291485548 * b;
  const l_ = 1 + S * kl,
    m_ = 1 + S * km,
    s_ = 1 + S * ks;
  const l = l_ ** 3,
    m = m_ ** 3,
    s = s_ ** 3;
  const f = wl * l + wm * m + ws * s;
  const f1 = wl * 3 * kl * l_ * l_ + wm * 3 * km * m_ * m_ + ws * 3 * ks * s_ * s_;
  const f2 = wl * 6 * kl * kl * l_ + wm * 6 * km * km * m_ + ws * 6 * ks * ks * s_;
  return S - (f * f1) / (f1 * f1 - 0.5 * f * f2);
}
/** @param {number} a @param {number} b */
function findCusp(a, b) {
  const S = maxSaturation(a, b),
    rgb = okLab2Lin(1, S * a, S * b),
    L = Math.cbrt(1 / Math.max(rgb[0], rgb[1], rgb[2]));
  return { L, C: L * S };
}
/**
 * @param {number} a @param {number} b @param {number} L1 @param {number} C1 @param {number} L0
 * @param {{ L: number, C: number }} cusp
 */
function gamutT(a, b, L1, C1, L0, cusp) {
  if ((L1 - L0) * cusp.C - (cusp.L - L0) * C1 <= 0) return (cusp.C * L0) / (C1 * cusp.L + cusp.C * (L0 - L1));
  const t = (cusp.C * (L0 - 1)) / (C1 * (cusp.L - 1) + cusp.C * (L0 - L1));
  const dL = L1 - L0,
    dC = C1;
  const kl = 0.3963377774 * a + 0.2158037573 * b,
    km = -0.1055613458 * a - 0.0638541728 * b,
    ks = -0.0894841775 * a - 1.291485548 * b;
  const ldt = dL + dC * kl,
    mdt = dL + dC * km,
    sdt = dL + dC * ks;
  const L = L0 * (1 - t) + t * L1,
    C = t * C1;
  const l_ = L + C * kl,
    m_ = L + C * km,
    s_ = L + C * ks;
  const l = l_ ** 3,
    m = m_ ** 3,
    s = s_ ** 3;
  const l1 = 3 * ldt * l_ * l_,
    m1 = 3 * mdt * m_ * m_,
    s1 = 3 * sdt * s_ * s_;
  const l2 = 6 * ldt * ldt * l_,
    m2 = 6 * mdt * mdt * m_,
    s2 = 6 * sdt * sdt * s_;
  /** @param {number} w0 @param {number} w1 @param {number} w2 */
  const step = (w0, w1, w2) => {
    const f = w0 * l + w1 * m + w2 * s - 1,
      f1 = w0 * l1 + w1 * m1 + w2 * s1,
      f2 = w0 * l2 + w1 * m2 + w2 * s2;
    const u = f1 / (f1 * f1 - 0.5 * f * f2);
    return u >= 0 ? -f * u : Infinity;
  };
  return (
    t +
    Math.min(
      step(4.0767416621, -3.3077115913, 0.2309699292),
      step(-1.2684380046, 2.6097574011, -0.3413193965),
      step(-0.0041960863, -0.7034186147, 1.707614701)
    )
  );
}
/**
 * Largest OKLab chroma sRGB holds at lightness L and hue h (degrees), from the analytic gamut cusp.
 * @param {number} L
 * @param {number} h
 */
export function maxChroma(L, h) {
  if (L <= 0.0001 || L >= 0.9999) return 0;
  const r = (h * Math.PI) / 180,
    a = Math.cos(r),
    b = Math.sin(r);
  return Math.max(0, gamutT(a, b, L, 1, L, findCusp(a, b)));
}
/** @param {number} L @param {number} a @param {number} b */
function getCs(L, a, b) {
  const cusp = findCusp(a, b),
    Cmax = gamutT(a, b, L, 1, L, cusp);
  const k = Cmax / Math.min(L * (cusp.C / cusp.L), (1 - L) * (cusp.C / (1 - cusp.L)));
  const Smid =
    0.11516993 +
    1 /
      (7.4477897 +
        4.1590124 * b +
        a * (-2.19557347 + 1.75198401 * b + a * (-2.13704948 - 10.02301043 * b + a * (-4.24894561 + 5.38770819 * b + 4.69891013 * a))));
  const Tmid =
    0.11239642 +
    1 /
      (1.6132032 -
        0.68124379 * b +
        a * (0.40370612 + 0.90148123 * b + a * (-0.27087943 + 0.6122399 * b + a * (0.00299215 - 0.45399568 * b - 0.14661872 * a))));
  let Ca = L * Smid,
    Cb = (1 - L) * Tmid;
  const Cmid = 0.9 * k * Math.sqrt(Math.sqrt(1 / (1 / Ca ** 4 + 1 / Cb ** 4)));
  Ca = L * 0.4;
  Cb = (1 - L) * 0.8;
  return { C0: Math.sqrt(1 / (1 / Ca ** 2 + 1 / Cb ** 2)), Cmid, Cmax };
}

/**
 * Okhsl [h 0–360, s 0–100, l 0–100] → sRGB [0–255…] (unclamped)
 * @param {number} H @param {number} S @param {number} Lp
 */
export function okhslToRgb(H, S, Lp) {
  const l = Lp / 100,
    sat = S / 100;
  if (l >= 1) return [255, 255, 255];
  if (l <= 0) return [0, 0, 0];
  const a = Math.cos((H * Math.PI) / 180),
    b = Math.sin((H * Math.PI) / 180),
    L = toeInv(l);
  const { C0, Cmid, Cmax } = getCs(L, a, b);
  let C;
  if (sat < 0.8) {
    const t = 1.25 * sat,
      k1 = 0.8 * C0,
      k2 = 1 - k1 / Cmid;
    C = (t * k1) / (1 - k2 * t);
  } else {
    const t = (sat - 0.8) / 0.2,
      k1 = (0.2 * Cmid * Cmid * 1.5625) / C0,
      k2 = 1 - k1 / (Cmax - Cmid);
    C = Cmid + (t * k1) / (1 - k2 * t);
  }
  return oklabToRgb(L, C * a, C * b);
}

/**
 * "#RRGGBB" → Okhsl [h 0–360, s 0–100, l 0–100]. Greys keep `prevHue` (or 0).
 * @param {string} hex
 * @param {number} [prevHue]
 * @returns {number[]}
 */
export function hexToOkhsl(hex, prevHue = 0) {
  const { L, a: A, b: B } = hexToOklab(hex);
  const C = Math.hypot(A, B),
    l = toe(L);
  if (C < 1e-6 || L <= 1e-6 || L >= 1 - 1e-6) return [prevHue, 0, clamp(l, 0, 1) * 100];
  const a = A / C,
    b = B / C;
  let h = (Math.atan2(B, A) * 180) / Math.PI;
  if (h < 0) h += 360;
  const { C0, Cmid, Cmax } = getCs(L, a, b);
  let s;
  if (C < Cmid) {
    const k1 = 0.8 * C0,
      k2 = 1 - k1 / Cmid;
    s = (0.8 * C) / (k1 + k2 * C);
  } else {
    const k1 = (0.2 * Cmid * Cmid * 1.5625) / C0,
      k2 = 1 - k1 / (Cmax - Cmid);
    s = 0.8 + (0.2 * (C - Cmid)) / (k1 + k2 * (C - Cmid));
  }
  return [h, clamp(s * 100, 0, 100), clamp(l * 100, 0, 100)];
}
