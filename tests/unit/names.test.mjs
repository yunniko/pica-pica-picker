// The XKCD names load on demand (D013): nearest names are "" until the table arrives, one load serves
// every caller, and a load does not block exact names. Its own file, so the table starts unloaded.
import { test } from "node:test";
import assert from "node:assert/strict";
import { nearestXkcd, loadXkcd } from "../../src/core/names.js";

test("the XKCD table loads once, on demand; nearest names are empty until it has", async () => {
  assert.equal(nearestXkcd("#FF0000"), "");
  const a = loadXkcd(),
    b = loadXkcd();
  assert.equal(a, b, "a second caller shares the first load");
  await a;
  assert.equal(nearestXkcd("#FF0000"), "Fire engine red");
  await loadXkcd(); // already loaded: resolves at once
});
