// Lazy XKCD names (D013): the table is fetched only when names are shown, and the name of a free colour
// appears once it has arrived; `namesReady` says when.
import { test, expect } from "./helpers/test.mjs";
import { P, openFixture, mount, shadow } from "./helpers/picker.mjs";

/** Open the fixture, recording every request for the XKCD table. */
async function openCounting(page) {
  const fetched = [];
  page.on("request", (r) => /\/xkcd(-\w+\.min)?\.js$/.test(new URL(r.url()).pathname) && fetched.push(r.url()));
  await openFixture(page);
  return fetched;
}

test("with names hidden the XKCD table is never fetched", async ({ page }) => {
  const fetched = await openCounting(page);
  await mount(page, { "show-name": "false" }, { current: "#123457" });
  await page.evaluate(() => window.nextFrame());
  expect(await page.locator(P).evaluate((el) => el.colorName("#123457"))).toBe("");
  expect(fetched).toEqual([]);
});

test("a free colour's XKCD name appears once the table has loaded", async ({ page }) => {
  const fetched = await openCounting(page);
  await mount(page, {}, { current: "#123457" });
  await shadow(page, "[data-act=tab-all]").click(); // the name sits beside the hex field
  await page.locator(P).evaluate((el) => el.namesReady);
  await expect(shadow(page, ".cname")).toHaveText(/^≈ \S/);
  expect(fetched).toHaveLength(1);
});

test("namesReady resolves at once when names do not come from XKCD", async ({ page }) => {
  const fetched = await openCounting(page);
  await mount(page, { "name-source": "palettes" }, { current: "#123457" });
  const name = await page.locator(P).evaluate(async (el) => (await el.namesReady, el.colorName("#123457")));
  expect(name).not.toBe("");
  expect(fetched).toEqual([]);
});
