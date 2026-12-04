// The theme presets keep WCAG contrast, and the stylesheet has no colour outside its tokens (D015).
import { test } from "node:test";
import assert from "node:assert/strict";
import { THEMES, STYLE } from "../../src/view/styles.js";
import { contrast, luminance, textOn } from "../../src/core/contrast.js";
import { enumProblem } from "../../src/core/options.js";

test("contrast: known pairs", () => {
  assert.equal(Math.round(contrast("#000000", "#FFFFFF") * 100) / 100, 21);
  assert.equal(contrast("#777777", "#777777"), 1);
  assert.equal(luminance("#FFFFFF"), 1);
  assert.equal(textOn("#FFFF00", "#0B1020", "#FFFFFF"), "#0B1020");
  assert.equal(textOn("#1E3A8A", "#0B1020", "#FFFFFF"), "#FFFFFF");
});

for (const [name, t] of Object.entries(THEMES)) {
  test(`${name} theme: text 4.5:1, controls 3:1`, () => {
    /** [foreground, background, minimum] */
    const pairs = [
      ["text", "bg", 4.5],
      ["text", "bg-sunken", 4.5],
      ["muted", "bg", 4.5],
      ["muted", "bg-sunken", 4.5],
      ["button-text", "button", 4.5],
      ["text", "selected", 4.5],
      ["on-accent", "accent", 4.5],
      ["warn", "bg", 4.5],
      ["border", "bg", 3],
      ["border", "button", 3],
      ["accent", "bg", 3],
    ];
    for (const [fg, bg, min] of pairs) {
      const c = contrast(t[fg], t[bg]);
      assert.ok(c >= min, `${name}: ${fg} on ${bg} is ${c.toFixed(2)}:1, needs ${min}:1`);
    }
  });
}

test("stylesheet: no colour literal outside the tokens, the hue gradient and the rings over user colours", () => {
  let css = STYLE;
  for (const t of Object.values(THEMES)) for (const v of Object.values(t)) css = css.split(v).join("");
  css = css.replace(/--hue-grad:[^;]+;/, "");
  const allowed = new Set(["#fff", "#000", "%23fff", "%23000", "rgba(0,0,0,.6)", "rgba(255,255,255,.6)"]);
  const found = css.match(/(%23|#)[0-9a-f]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/gi) || [];
  const stray = found.filter((x) => !allowed.has(x.toLowerCase()));
  assert.deepEqual(stray, []);
});

test("enum options: unknown values are named, known ones pass", () => {
  assert.equal(enumProblem("theme", "dark"), null);
  assert.equal(enumProblem("theme", null), null);
  assert.match(String(enumProblem("theme", "dim")), /theme: "dim" is not one of auto, dark, light/);
  assert.equal(enumProblem("heading", "anything"), null);
});
