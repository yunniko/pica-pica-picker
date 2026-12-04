// Table tests for the pure modules under src/core/ (node:test, no browser). Run: npm run test:unit
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  OPTIONS,
  optionForAttribute,
  parseAttribute,
  coerceProperty,
  sortOptions,
  filterOptions,
  modelOptions,
} from "../../src/core/options.js";
import { startSort, startSimilar, greyChroma } from "../../src/core/options.js";
import { DEFAULT_STRINGS, fmt } from "../../src/core/strings.js";
import { normPalette, acceptPalettes, normalizePalettes, swatchByHex, swatchById, PaletteCache } from "../../src/core/palette-model.js";
import { searchHit, codeTier, byCodeTier, matchSwatches, sortSwatches } from "../../src/core/swatch-query.js";
import { initialState, applySelection, selectionOutcome } from "../../src/core/selection.js";
import { sliderSpec, CHANNELS } from "../../src/core/color-models.js";
import { nearestXkcd, nearestSwatchName } from "../../src/core/names.js";

/** Collect console.warn calls made by `fn`. */
function warnings(fn) {
  const seen = [];
  const orig = console.warn;
  console.warn = (m) => seen.push(String(m));
  try {
    return { value: fn(), seen };
  } finally {
    console.warn = orig;
  }
}

const pal = (id, sw) => ({ id, name: id.toUpperCase(), swatches: sw });
const P1 = pal("p1", [
  { id: "a", name: "Red A", hex: "#FF0000", code: "01" },
  { id: "b", name: "Red B", hex: "#FF0000", code: "02" },
  { id: "c", name: "Blue", hex: "#0000FF", code: "10" },
  { id: "d", name: "Grey", hex: "#808080", code: "X7" },
  { id: "e", name: "Dark grey", hex: "#404040", code: "0099" },
]);

test("every option has an attribute that maps back to it", () => {
  for (const [name, [attr]] of Object.entries(OPTIONS)) assert.equal(optionForAttribute(attr), name);
  assert.equal(optionForAttribute("no-such-attribute"), undefined);
});

test("attributes parse per type; unparseable values give the default", () => {
  const cases = [
    ["bool", "", null, true],
    ["bool", "false", null, false],
    ["num", "7", 3, 7],
    ["num", "", 3, 3],
    ["num", " ", 3, 3],
    ["num", "x", 3, 3],
    ["list", "a, b c", null, ["a", "b", "c"]],
    ["list", "none", null, []],
    ["json", '{"x":1}', null, { x: 1 }],
    ["json", "{bad", "d", "d"],
    ["str", "hello", null, "hello"],
  ];
  for (const [type, raw, def, want] of cases) assert.deepEqual(parseAttribute(type, raw, def), want, `${type} ${JSON.stringify(raw)}`);
});

test("boolean properties read like the attribute", () => {
  assert.equal(coerceProperty("touch", "false"), false);
  assert.equal(coerceProperty("touch", false), false);
  assert.equal(coerceProperty("touch", ""), true);
  assert.equal(coerceProperty("touch", undefined), undefined);
  assert.equal(coerceProperty("greyChroma", "0"), "0");
});

test("sort, filter and model lists drop what they do not know", () => {
  const cmp = () => 0;
  assert.deepEqual(
    sortOptions(["hue", "bogus", { id: "mine", compare: cmp }, { id: "nofn" }]).map((o) => o.id),
    ["hue", "mine"]
  );
  assert.equal(sortOptions(undefined).length, 5);
  assert.deepEqual(filterOptions(["light", "x"]), ["light"]);
  assert.deepEqual(modelOptions(["okhsl", "hsv"]), ["okhsl"]);
  assert.deepEqual(modelOptions(null), ["lab", "rgb", "cmyk", "okhsl"]);
});

test("starting sort, similar filters and grey threshold", () => {
  assert.deepEqual(startSort("-hue", []), { key: "hue", dir: -1 });
  assert.deepEqual(startSort("none", []), { key: "default", dir: 1 });
  assert.deepEqual(startSort("mine", ["mine"]), { key: "mine", dir: 1 });
  assert.deepEqual(startSort("unknown", []), { key: "default", dir: 1 });
  assert.deepEqual(startSimilar(["hue", "lightness"], 99), { fH: true, fS: false, fL: true, tol: 40 });
  assert.deepEqual(startSimilar(null, "x"), { fH: false, fS: false, fL: false, tol: null });
  assert.equal(greyChroma(0), 0);
  assert.equal(greyChroma(-1), 0.03);
  assert.equal(greyChroma("x"), 0.03);
});

test("strings format their placeholders and every default is text", () => {
  assert.equal(fmt("{0} of {1}", 3, 7), "3 of 7");
  assert.equal(fmt("{0} and {2}", "a"), "a and ");
  for (const [k, v] of Object.entries(DEFAULT_STRINGS)) assert.equal(typeof v, "string", k);
});

test("palettes: malformed entries are skipped with a warning", () => {
  const { value, seen } = warnings(() => normPalette({ id: "m", swatches: [null, { hex: "nope" }, { hex: "#abc", name: "ok" }] }, 0));
  assert.deepEqual(
    value.swatches.map((s) => s.hex),
    ["#AABBCC"]
  );
  assert.equal(value.swatches[0].id, "#AABBCC", "a swatch without id uses its hex");
  assert.equal(seen.length, 2);
  assert.equal(warnings(() => normPalette({ swatches: "x" }, 4)).value.id, "palette-4");
});

test("palettes: acceptPalettes keeps objects and falls back to the built-ins", () => {
  assert.equal(acceptPalettes(null), null);
  assert.equal(warnings(() => acceptPalettes("x")).value, null);
  const { value, seen } = warnings(() => acceptPalettes([P1, 3]));
  assert.deepEqual(value, [P1]);
  assert.equal(seen.length, 1);
});

test("palettes: a repeated id gets its index, and its swatches follow", () => {
  const twin = pal("p1", [{ id: "z", name: "Z", hex: "#123456" }]);
  const { value } = warnings(() => normalizePalettes([P1, twin]));
  assert.deepEqual(
    value.map((p) => p.id),
    ["p1", "p1-1"]
  );
  assert.equal(value[1].swatches[0].paletteId, "p1-1");
});

test("palettes: the cache re-normalises only for a new source or after reset", () => {
  const cache = new PaletteCache();
  const src = [P1];
  const first = cache.of(src);
  assert.equal(cache.of(src), first);
  cache.reset();
  assert.notEqual(cache.of(src), first);
});

test("swatch lookups prefer the named, then the active palette", () => {
  const other = pal("p2", [{ id: "a", name: "Other A", hex: "#FF0000" }]);
  const all = normalizePalettes([P1, other]);
  assert.equal(swatchByHex(all, all[1], "#FF0000")?.paletteId, "p2");
  assert.equal(swatchByHex(all, all[0], "#FF0000")?.id, "a");
  assert.equal(swatchByHex(all, all[0], "#010203"), null);
  assert.equal(swatchById(all, all[0], "a", "p2")?.name, "Other A");
  assert.equal(swatchById(all, all[1], "c")?.name, "Blue");
  assert.equal(swatchById(all, all[0], null), null);
});

test("search: names, codes, and numeric codes with leading zeros", () => {
  const [p] = normalizePalettes([P1]);
  const by = (id) => p.swatches.find((s) => s.id === id);
  assert.ok(searchHit(by("c"), "blu"));
  assert.ok(searchHit(by("e"), "99"));
  assert.ok(!searchHit(by("d"), "99"));
  assert.equal(codeTier(by("a"), "1"), 0);
  assert.equal(codeTier(by("c"), "1"), 1);
  assert.equal(codeTier(by("d"), "1"), 2);
  assert.deepEqual(
    byCodeTier(p.swatches, "1").map((s) => s.id),
    ["a", "c", "b", "d", "e"]
  );
});

test("similar: hue keeps colours near the reference and leaves greys out", () => {
  const [p] = normalizePalettes([P1]);
  const base = { sel: "#FF0000", query: "", fH: true, fS: false, fL: false, tol: 15, grey: 0.03, bands: null, units: "oklab", test: null };
  const r = matchSwatches(p.swatches, base);
  assert.deepEqual(
    [...r.set].map((s) => s.id),
    ["a", "b"]
  );
  assert.equal(r.active, true);
  const greys = matchSwatches(p.swatches, { ...base, sel: "#777777" });
  assert.deepEqual(
    [...greys.set].map((s) => s.id),
    ["d", "e"]
  );
  const custom = matchSwatches(p.swatches, { ...base, test: (_ref, sw) => sw.id === "c" });
  assert.deepEqual(
    [...custom.set].map((s) => s.id),
    ["c"]
  );
  assert.equal(matchSwatches(p.swatches, { ...base, fH: false }).active, false);
});

test("sorting keeps palette order on ties and reverses fully", () => {
  const [p] = normalizePalettes([P1]);
  const ids = (l) => l.map((s) => s.id).join("");
  assert.equal(ids(sortSwatches(p.swatches, "default", 1, 0.03, undefined)), "abcde");
  assert.equal(ids(sortSwatches(p.swatches, "default", -1, 0.03, undefined)), "edcba");
  assert.equal(ids(sortSwatches(p.swatches, "name", 1, 0.03, undefined)), "cedab");
  assert.equal(ids(sortSwatches(p.swatches, "light", 1, 0.03, undefined)), "ecdab");
  const custom = { id: "byCode", label: "Code", compare: (a, b) => b.code.localeCompare(a.code) };
  assert.equal(ids(sortSwatches(p.swatches, "byCode", 1, 0.03, custom)), "dcbae");
});

test("selection keeps identity and model values; greys keep the hue", () => {
  const s = initialState("#FF0000");
  applySelection(s, "#00FF00", { id: "g", paletteId: "p" });
  assert.deepEqual([s.sel, s.selId, s.selPal, s.labRaw], ["#00FF00", "g", "p", null]);
  const hue = s.hsv.h;
  applySelection(s, "#808080", {});
  assert.equal(s.hsv.h, hue);
  assert.equal(s.selId, null);
  applySelection(s, "#808080", { lab: [50, 1, 2] });
  assert.deepEqual(s.labRaw, [50, 1, 2]);
});

test("what a selection change sends", () => {
  assert.deepEqual(selectionOutcome(true, false), { commit: false, pending: false });
  assert.deepEqual(selectionOutcome(false, false), { commit: true, pending: false });
  assert.deepEqual(selectionOutcome(false, true), { commit: false, pending: true });
});

test("slider specs exist for every model with one range per channel", () => {
  const s = initialState("#336699");
  for (const [model, labels] of Object.entries(CHANNELS)) {
    const spec = sliderSpec(model, s);
    assert.ok(spec, model);
    assert.equal(spec.ranges.length, labels.length, model);
    assert.equal(spec.vals.length, labels.length, model);
  }
  assert.equal(sliderSpec("hsv", s), null);
  assert.equal(sliderSpec("rgb", s).resolve([51, 102, 153]).hex, "#336699");
});

test("colour names: nearest xkcd name, and swatch names with their palette", () => {
  assert.equal(nearestXkcd("#FF0000"), "Fire engine red");
  const pals = [pal("p1", [{ name: "Brick", hex: "#B22222" }]), pal("p2", [{ name: "Sky", hex: "#87CEEB" }])];
  assert.equal(nearestSwatchName("#B02020", pals), "Brick · P1");
  assert.equal(nearestSwatchName("#B02020", pals.slice(0, 1)), "Brick");
});

test("nearest swatch name: precomputed OKLab on normalised swatches gives the same answer as converting", () => {
  const rnd = (s) => () => (s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
  const r = rnd(7),
    hex = () =>
      "#" +
      Array.from({ length: 3 }, () =>
        Math.floor(r() * 256)
          .toString(16)
          .padStart(2, "0")
      )
        .join("")
        .toUpperCase();
  const raw = [{ id: "x", name: "X", swatches: Array.from({ length: 300 }, (_, i) => ({ name: "s" + i, hex: hex() })) }];
  const norm = normalizePalettes(raw);
  for (let i = 0; i < 50; i++) {
    const q = hex();
    assert.equal(nearestSwatchName(q, norm), nearestSwatchName(q, raw));
  }
});

test("swatch by hex: the first swatch with a repeated hex wins, through the per-palette map", () => {
  const [p] = normalizePalettes([
    pal("d", [
      { id: "one", hex: "#123456" },
      { id: "two", hex: "#123456" },
    ]),
  ]);
  assert.equal(swatchByHex([p], p, "#123456")?.id, "one");
  assert.equal(swatchByHex([p], p, "#123456"), swatchByHex([p], p, "#123456"));
});
test("a sort key with no compare function falls back to lightness (as in 0.7)", () => {
  const sw = [
    { L: 0.9, index: 0 },
    { L: 0.1, index: 1 },
    { L: 0.5, index: 2 },
  ];
  assert.deepEqual(
    sortSwatches(sw, "mine", 1, 0.02, { id: "mine", label: "Mine" }).map((c) => c.index),
    [1, 2, 0]
  );
});
