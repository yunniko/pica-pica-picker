// The package must import on a server (SSR) where there is no DOM.
import { test } from "node:test";
import assert from "node:assert/strict";

test("importing the package without a DOM does not throw", async () => {
  assert.equal(typeof globalThis.HTMLElement, "undefined");
  const m = await import("../../src/index.js");
  assert.equal(typeof m.PicaPicaPicker, "function");
  assert.equal(m.normalizeHex("#abc"), "#AABBCC");
  await import("../../src/mixer.js");
});
