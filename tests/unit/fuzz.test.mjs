// Seeded fuzz over the pure colour and selection logic. Replay a failure with FUZZ_SEED=<seed printed>.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as C from "../../src/color.js";
import { sliderSpec } from "../../src/core/color-models.js";
import { initialState, applySelection } from "../../src/core/selection.js";
import { mixGrid, paintPixels } from "../../src/mixer/image.js";
import { regularCorners } from "../../src/mixer/geometry.js";
import { SEED, rng, randomHex } from "./seeded.mjs";

const N = 3000;
const maxDiff = (a, b) => Math.max(...C.hexToRgb(a).map((v, i) => Math.abs(v - C.hexToRgb(b)[i])));

test(`RGB and CMYK round trips stay within rounding (seed ${SEED})`, () => {
  const rand = rng();
  for (let i = 0; i < N; i++) {
    const hex = randomHex(rand);
    assert.equal(C.rgbToHex(C.hexToRgb(hex)), hex, `rgb ${hex}`);
    // CMYK channels are whole percentages: 1% of 255 is 2.55, so a channel may move by 2.
    assert.ok(maxDiff(C.rgbToHex(C.cmykToRgb(...C.hexToCmyk(hex))), hex) <= 2, `cmyk ${hex}`);
  }
});

test(`OKHSL round trip is exact to 1 inside the gamut, 3 on its edge (seed ${SEED})`, () => {
  const rand = rng();
  for (let i = 0; i < N; i++) {
    const hex = randomHex(rand);
    const hsl = C.hexToOkhsl(hex);
    // At saturation 100 Ottosson's gamut boundary is an approximation, measured at most 3 off.
    const limit = hsl[1] > 99 ? 3 : 1;
    assert.ok(maxDiff(C.rgbToHex(C.okhslToRgb(...hsl)), hex) <= limit, `okhsl ${hex} ${hsl}`);
  }
});

test(`every sRGB colour is in gamut as the Lab view sees it (seed ${SEED})`, () => {
  // The out-of-gamut flag reads only Lab values the person set (labRaw). Selecting a real colour, or
  // returning the sliders to it, must leave none, even where its rounded Lab is a hair outside sRGB.
  const rand = rng();
  for (let i = 0; i < N; i++) {
    const hex = randomHex(rand);
    const s = initialState("#808080");
    applySelection(s, hex, {});
    assert.equal(s.labRaw, null, `select ${hex}`);
    const spec = /** @type {NonNullable<ReturnType<typeof sliderSpec>>} */ (sliderSpec("lab", s));
    const r = spec.resolve(spec.vals.slice());
    applySelection(s, r.hex, r.opts);
    assert.equal(s.labRaw, null, `sliders back on ${hex}`);
  }
});

test(`a Lab nudge and back returns the colour and its identity (seed ${SEED})`, () => {
  const rand = rng();
  for (let i = 0; i < N; i++) {
    const hex = randomHex(rand);
    const s = initialState(hex);
    applySelection(s, hex, { id: "sw", paletteId: "pal" });
    const start = /** @type {NonNullable<ReturnType<typeof sliderSpec>>} */ (sliderSpec("lab", s)).vals.slice();
    const ch = Math.floor(rand() * 3);
    const nudged = start.slice();
    nudged[ch] += ch === 0 ? (start[0] < 100 ? 1 : -1) : start[ch] < 127 ? 1 : -1;
    const r1 = sliderSpec("lab", s).resolve(nudged);
    applySelection(s, r1.hex, r1.opts);
    const r2 = sliderSpec("lab", s).resolve(start);
    assert.equal(r2.hex, hex, `hex after nudge of ${hex} channel ${ch}`);
    assert.equal(r2.anchored, true);
    assert.deepEqual([r2.opts.id, r2.opts.paletteId], ["sw", "pal"]);
  }
});

test(`the Mixer light image is the same bytes every time it is computed (seed ${SEED})`, () => {
  const rand = rng();
  for (let i = 0; i < 20; i++) {
    const phi = rand() * 360,
      L = 0.2 + rand() * 0.6,
      corners = rand() < 0.2 ? null : regularCorners(3 + Math.floor(rand() * 4)),
      w = 24;
    const a = new Uint8ClampedArray(w * w * 4),
      b = new Uint8ClampedArray(w * w * 4);
    paintPixels(a, mixGrid(phi, corners, "light", w), w, L);
    paintPixels(b, mixGrid(phi, corners, "light", w), w, L);
    assert.deepEqual(a, b, `phi ${phi} L ${L}`);
  }
});
