// `import "pica-pica-picker/xkcd"` installs the XKCD names at once (D013).
import { test } from "node:test";
import assert from "node:assert/strict";
import "../../src/xkcd-names.js";
import { nearestXkcd } from "../../src/core/names.js";

test("the eager xkcd entry makes nearest names available synchronously", () => {
  assert.equal(nearestXkcd("#FF0000"), "Fire engine red");
});
