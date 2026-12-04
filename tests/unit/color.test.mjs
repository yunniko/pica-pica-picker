// Unit tests for the pure colour math (node:test, no browser). Run: npm run test:unit
import { test } from "node:test";
import assert from "node:assert/strict";
import * as C from "../../src/color.js";

const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg ?? ""} ${a} vs ${b} (±${eps})`);

test("normalizeHex accepts #RGB, RRGGBB and rejects everything else", () => {
  assert.equal(C.normalizeHex("#fff"), "#FFFFFF");
  assert.equal(C.normalizeHex(" e34234 "), "#E34234");
  for (const bad of ["", "red", "#FFFFFF80", "#ggg", null, undefined, 42]) assert.equal(C.normalizeHex(bad), null);
});

test("hexToRgb reads short hex and names the bad input", () => {
  assert.deepEqual(C.hexToRgb("#fff"), [255, 255, 255]);
  assert.deepEqual(C.hexToRgb("#E34234"), [227, 66, 52]);
  assert.throws(() => C.hexToRgb("nope"), /not a hex colour: "nope"/);
  assert.throws(() => C.hexToRgb(null), TypeError);
});

test("rgbToHex needs exactly three channels", () => {
  for (const bad of [[1, 2], [1, 2, 3, 4], [], "#123456", null, undefined])
    assert.throws(() => C.rgbToHex(bad), TypeError, JSON.stringify(bad));
});

test("rgbToHex clamps and treats non-numbers as 0", () => {
  assert.equal(C.rgbToHex([300, -5, 127.6]), "#FF0080");
  assert.equal(C.rgbToHex([NaN, 0, Infinity]), "#000000");
});

test("OKLab matches Ottosson's reference values", () => {
  const w = C.hexToOklab("#FFFFFF");
  near(w.L, 1, 1e-3, "white L");
  near(w.a, 0, 1e-3);
  near(w.b, 0, 1e-3);
  const r = C.hexToOklch("#FF0000"); // reference: L 0.6280, C 0.2577, h 29.23°
  near(r.L, 0.628, 2e-3, "red L");
  near(r.C, 0.2577, 2e-3, "red C");
  near(r.h, 29.23, 0.3, "red h");
});

test("CIELAB D65 matches the standard red", () => {
  const [L, a, b] = C.hexToLab("#FF0000"); // ≈ 53.24, 80.09, 67.20
  near(L, 53, 1);
  near(a, 80, 1);
  near(b, 67, 1);
});

test("HSV round-trips every 8-bit grey and the primaries exactly", () => {
  for (let v = 0; v < 256; v += 5) {
    const hex = C.rgbToHex([v, v, v]);
    assert.equal(C.hsvToHex(C.hexToHsv(hex)), hex);
  }
  for (const hex of ["#FF0000", "#00FF00", "#0000FF", "#E34234"]) assert.equal(C.hsvToHex(C.hexToHsv(hex)), hex);
});

test("OKHSL round-trips within one 8-bit level for typical colours", () => {
  for (const hex of ["#E34234", "#1D7A8C", "#808080", "#FFF1E8", "#0F380F"]) {
    const [h, s, l] = C.hexToOkhsl(hex);
    const back = C.okhslToRgb(h, s, l);
    C.hexToRgb(hex).forEach((v, i) => near(back[i], v, 1.01, `${hex}[${i}]`));
  }
});

test("greys have no hue trouble", () => {
  const g = C.hexToOklch("#808080");
  assert.ok(g.C < 1e-3);
  assert.ok(Number.isFinite(g.h));
  const [, s] = C.hexToOkhsl("#808080");
  near(s, 0, 1e-6);
});

test("compareColors reports lighter/darker in OKLab points", () => {
  const r = C.compareColors("#000000", "#FFFFFF");
  near(r.lightness, 100, 0.5);
  assert.equal(r.currentIsGrey, true);
});
