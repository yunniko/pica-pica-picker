// The Mixer's pure parts (D014): analytic gamut, bounded pigment cache, rotation-free light raster.
import { test } from "node:test";
import assert from "node:assert/strict";
import { maxChroma, oklabToRgb } from "../../src/color.js";
import { mixGrid, paintPixels } from "../../src/mixer/image.js";
import { mixHS, CPIG_CAP, pigmentCacheSize, clearPigmentCache } from "../../src/mixer/pigments.js";
import { regularCorners } from "../../src/mixer/geometry.js";
import { MIXER_STYLE } from "../../src/mixer/styles.js";

/** The sRGB boundary found by a fine, strict bisection. */
function strictMax(L, h) {
  const r = (h * Math.PI) / 180;
  const inside = (C) => oklabToRgb(L, C * Math.cos(r), C * Math.sin(r)).every((v) => v >= -1e-6 && v <= 255 + 1e-6);
  let lo = 0,
    hi = 0.5;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    inside(m) ? (lo = m) : (hi = m);
  }
  return lo;
}

test("maxChroma is within 2.5% of the strict sRGB boundary", () => {
  let worst = 0;
  for (let i = 5; i < 49; i += 2)
    for (let h = 0; h < 360; h += 7) {
      const ref = strictMax(i / 50, h);
      if (ref > 0.01) worst = Math.max(worst, Math.abs(maxChroma(i / 50, h) - ref) / ref);
    }
  assert.ok(worst < 0.025, `worst relative error ${(worst * 100).toFixed(2)}%`);
  assert.equal(maxChroma(0, 30), 0);
  assert.equal(maxChroma(1, 30), 0);
});

test("light mixing: a grid at rotation 0 painted with the rotation added matches one computed rotated", () => {
  const corners = regularCorners(4),
    w = 40,
    L = 0.62;
  for (const phi of [0, 37.5, 200]) {
    const direct = new Uint8ClampedArray(w * w * 4),
      reused = new Uint8ClampedArray(w * w * 4);
    paintPixels(direct, mixGrid(phi, corners, "light", w), w, L);
    paintPixels(reused, mixGrid(0, corners, "light", w), w, L, phi);
    let worst = 0;
    for (let i = 0; i < direct.length; i++) worst = Math.max(worst, Math.abs(direct[i] - reused[i]));
    assert.ok(worst <= 1, `rotation ${phi}: channels differ by up to ${worst}`);
  }
});

test("the corner pigment cache stays under its cap", () => {
  clearPigmentCache();
  const corners = regularCorners(6);
  for (let step = 0; step < 60; step++) {
    const pulled = corners.map((c, i) => ({ a: c.a + step * 3 + i, r: 0.3 + ((step * 7 + i) % 60) / 100 }));
    mixHS({ phi: step * 5, x: 0.1, y: -0.2 }, pulled, "paint");
  }
  assert.ok(pigmentCacheSize() <= CPIG_CAP, `${pigmentCacheSize()} entries`);
  assert.ok(pigmentCacheSize() > 0);
  clearPigmentCache();
  assert.equal(pigmentCacheSize(), 0);
});

test("the Mixer stylesheet has no colour outside the theme tokens and the rings", () => {
  const found = MIXER_STYLE.match(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/gi) || [];
  assert.deepEqual(
    found.filter((x) => !["#fff", "#000"].includes(x.toLowerCase())),
    []
  );
});
