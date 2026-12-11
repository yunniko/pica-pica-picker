// Touch gestures on a phone-sized page: a vertical swipe over the picker scrolls the page and changes
// nothing; a tap, a sideways drag, or a press held still and then dragged changes the control (D021).
// Real touch input needs Chromium's DevTools protocol, so these run on Chromium only.
import { test, expect } from "./helpers/test.mjs";
import { openFixture, mount, events, shadow, run } from "./helpers/picker.mjs";

// a phone: Android Chrome moves a native slider's thumb on touchstart, desktop Chrome does not
test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 700 } });
// eslint-disable-next-line playwright/no-skipped-test -- real touch input needs the Chromium DevTools protocol
test.skip(({ browserName }) => browserName !== "chromium", "touch input is dispatched through the Chromium DevTools protocol");

/**
 * A one-finger gesture through the browser's own input pipeline, so touch-action, scrolling and
 * pointercancel behave as on a phone.
 * @param {import("@playwright/test").Page} page
 * @param {{ x: number, y: number }} from
 * @param {{ dx: number, dy: number, hold?: number, steps?: number }} how
 */
async function swipe(page, from, { dx, dy, hold = 0, steps = 10 }) {
  const cdp = await page.context().newCDPSession(page);
  const point = (x, y) => ({ touchPoints: [{ x: Math.round(x), y: Math.round(y) }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", ...point(from.x, from.y) });
  // eslint-disable-next-line playwright/no-wait-for-timeout -- a press held still is the gesture under test
  if (hold) await page.waitForTimeout(hold);
  for (let i = 1; i <= steps; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", ...point(from.x + (dx * i) / steps, from.y + (dy * i) / steps) });
    // eslint-disable-next-line playwright/no-wait-for-timeout -- real time between moves, so each lands in its own frame
    await page.waitForTimeout(16);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
  await page.evaluate(() => window.nextFrame());
}

/** A point a quarter of the way along a control (away from where #808080 puts a thumb), in viewport coordinates. */
async function quarter(page, sel) {
  const b = await shadow(page, sel).first().boundingBox();
  if (!b) throw new Error("no box for " + sel);
  return { x: b.x + b.width / 4, y: b.y + b.height / 2 };
}

const scrollY = (page) => page.evaluate(() => window.scrollY);

test.beforeEach(async ({ page }) => {
  await openFixture(page);
  // a page taller than the screen, as when the picker does not fit on a phone
  await page.evaluate(() => (document.body.style.minHeight = "3000px"));
  await mount(page, { confirm: "false", current: "#808080" }, {});
  await shadow(page, "[data-act=tab-all]").click();
});

for (const [name, sel] of [
  ["colour field", ".sv"],
  ["hue slider", ".huein"],
  ["channel slider", '.sr[data-i="0"]'],
]) {
  test(`a vertical swipe over the ${name} scrolls the page and changes nothing`, async ({ page }) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    const at = await quarter(page, sel);
    await swipe(page, at, { dx: 0, dy: -120 });
    expect(await scrollY(page)).toBeGreaterThan(40);
    expect(await run(page, (el) => el.current)).toBe("#808080");
    expect(await events(page, "preview")).toHaveLength(0);
  });
}

test("a vertical swipe over the Mixer field scrolls the page and changes nothing", async ({ page }) => {
  await shadow(page, "[data-act=tab-mixer]").click();
  await expect(shadow(page, ".mx-field")).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  const before = await run(page, (el) => el.current);
  const n = (await events(page, "preview")).length;
  await swipe(page, await quarter(page, ".mx-field"), { dx: 0, dy: -120 });
  expect(await scrollY(page)).toBeGreaterThan(40);
  expect(await run(page, (el) => el.current)).toBe(before);
  expect(await events(page, "preview")).toHaveLength(n);
});

test("a tap on the colour field picks the point tapped", async ({ page }) => {
  const b = await shadow(page, ".sv").boundingBox();
  await page.touchscreen.tap(b.x + b.width - 4, b.y + 4);
  await expect.poll(() => run(page, (el) => el.current)).not.toBe("#808080");
  expect(await events(page, "commit")).toHaveLength(1);
});

test("a sideways drag on the colour field moves the colour and does not scroll", async ({ page }) => {
  await page.evaluate(() => window.scrollTo(0, 0));
  const b = await shadow(page, ".sv").boundingBox();
  await swipe(page, { x: b.x + 20, y: b.y + b.height / 2 }, { dx: 150, dy: 10 });
  expect(await scrollY(page)).toBe(0);
  expect(await run(page, (el) => el.current)).not.toBe("#808080");
  expect(await events(page, "commit")).toHaveLength(1);
});

test("a press held still, then dragged up, changes brightness instead of scrolling", async ({ page }) => {
  await page.evaluate(() => window.scrollTo(0, 0));
  const b = await shadow(page, ".sv").boundingBox();
  await swipe(page, { x: b.x + b.width / 2, y: b.y + b.height - 10 }, { dx: 0, dy: -(b.height - 30), hold: 450 });
  expect(await scrollY(page)).toBe(0);
  // brightness is the largest channel: from #808080 (50 %) to near the top of the field
  const hex = await run(page, (el) => el.current);
  expect(Math.max(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)))).toBeGreaterThan(200);
  expect(await events(page, "commit")).toHaveLength(1);
});

test("a sideways drag on the hue slider changes the hue", async ({ page }) => {
  await page.evaluate(() => window.scrollTo(0, 0));
  await run(page, (el) => (el.current = "#cc3333"));
  const b = await shadow(page, ".huein").boundingBox();
  await swipe(page, { x: b.x + 10, y: b.y + b.height / 2 }, { dx: b.width / 2, dy: 0 });
  expect(await scrollY(page)).toBe(0);
  expect(await run(page, (el) => el.current)).not.toBe("#CC3333");
});
