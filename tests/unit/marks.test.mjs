// Marks keyed by palette and id (D010): a bare id marks that id in every palette, and turning one swatch's
// mark off leaves the same id marked in the other palettes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Marks } from "../../src/core/marks.js";

test("turning off a bare-id mark keeps it in the other palettes that have the id", () => {
  const m = new Marks();
  m.assign(["5"]);
  assert.equal(m.toggle({ id: "5", paletteId: "A" }, ["A", "B"]), false);
  assert.equal(m.has({ id: "5", paletteId: "A" }), false);
  assert.equal(m.has({ id: "5", paletteId: "B" }), true);
  assert.deepEqual(m.list(), [{ id: "5", paletteId: "B" }]);
});

test("a pair mark toggles on and off without touching other palettes", () => {
  const m = new Marks();
  assert.equal(m.toggle({ id: "x", paletteId: "A" }), true);
  assert.equal(m.has({ id: "x", paletteId: "B" }), false);
  assert.equal(m.toggle({ id: "x", paletteId: "A" }), false);
  assert.deepEqual(m.list(), []);
});
