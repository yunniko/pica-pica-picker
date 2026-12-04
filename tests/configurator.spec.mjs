// The published configurator page (demo/index.html): options drive the live picker, the code and the link.
import { test, expect } from "./helpers/test.mjs";

const picker = (page) => page.locator("#host pica-pica-picker");

// The page loads about 44 unbundled modules (about 1.8 s alone, 5–7 s with six Firefox workers) and some
// tests load it twice; the default 20 s limit measured the machine's load, not the page.
test.describe.configure({ timeout: 45000 });

test("loads with the header picture, a live picker and generated code", async ({ page }) => {
  await page.goto("/demo/");
  await expect(picker(page)).toHaveCount(1);
  const img = page.locator("header img.hero");
  await expect(img).toBeVisible();
  expect(await img.evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
  await expect(page.locator("#out")).toContainText('<pica-pica-picker id="picker"');
  await expect(page.locator("#out")).toContainText('import "pica-pica-picker/mixer";');
});

test("an option changes the picker, the code and the shareable link", async ({ page }) => {
  await page.goto("/demo/");
  await page.locator("#f-confirm").uncheck();
  await expect(page.locator("#out")).toContainText('confirm="false"');
  expect(await picker(page).evaluate((el) => el.confirm)).toBe(false);
  await expect(picker(page).locator("[data-act=ok]")).toHaveCount(0);
  expect(decodeURIComponent(new URL(page.url()).hash)).toContain('"confirm":false');
  await page.reload();
  await expect(page.locator("#f-confirm")).not.toBeChecked();
  expect(await picker(page).evaluate((el) => el.confirm)).toBe(false);
});

test("a commit in the picker shows in the event log", async ({ page }) => {
  await page.goto("/demo/");
  await page.locator("#f-confirm").uncheck();
  await picker(page).locator(".cell").first().click();
  await expect(page.locator("#log")).toContainText("commit");
});

test("custom JSON palettes are used, and broken JSON says why", async ({ page }) => {
  await page.goto("/demo/");
  await page.locator("#f-paletteSet").selectOption("custom");
  expect(await picker(page).evaluate((el) => el.palettes[0].id)).toBe("brand");
  await page.locator("#f-customJson").fill("[{");
  await expect(page.locator("#json-err")).toContainText("Not used");
});

test("turning the Mixer off reloads without it and drops the import", async ({ page }) => {
  await page.goto("/demo/");
  await Promise.all([page.waitForEvent("load"), page.locator("#f-mixer").uncheck()]);
  await expect(page.locator("#out")).not.toContainText("pica-pica-picker/mixer");
  await expect(picker(page).locator("[data-act=tab-mixer]")).toHaveCount(0);
});

test("phone width: no sideways page scroll", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/demo/");
  await expect(picker(page)).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test("the Threads code defines what it uses, and attribute values are escaped", async ({ page }) => {
  await page.goto("/demo/");
  await page.locator("#f-paletteSet").selectOption("threads");
  const code = await page.locator("#out").textContent();
  expect(code).toContain("const threads = {");
  expect(code.indexOf("const threads")).toBeLessThan(code.indexOf("picker.palettes = [threads]"));
  expect(code).toContain('<script type="importmap">');
  await page.locator("#f-heading").fill('Say "hi" & <go>');
  await expect(page.locator("#out")).toContainText('heading="Say &quot;hi&quot; &amp; &lt;go>"');
});

test("an option change keeps what the person did in the picker: swatch, sort and tab", async ({ page }) => {
  await page.goto("/demo/");
  await page.locator("#f-confirm").uncheck();
  const p = picker(page);
  await p.locator('[data-act="tab-pal"]').nth(1).click();
  await p.locator('[data-act="sort"][data-key="hue"]').click();
  await p.locator(".cell").nth(3).click();
  const before = await p.evaluate((el) => [el.current, el.selectedId, el.sort, el.palette]);
  await page.locator("#f-touch").check();
  await expect(p).toHaveJSProperty("touch", true);
  expect(await p.evaluate((el) => [el.current, el.selectedId, el.sort, el.palette])).toEqual(before);
});

test("editing a start value shows it even after the person changed that setting", async ({ page }) => {
  await page.goto("/demo/");
  const p = picker(page);
  await p.locator('[data-act="sort"][data-key="hue"]').click();
  await page.locator("#f-defaultSort").selectOption("name");
  await expect(p).toHaveJSProperty("sort", "name");
});

test("a colour committed in the preview survives an option change", async ({ page }) => {
  await page.goto("/demo/");
  await page.locator("#f-confirm").uncheck();
  await picker(page).locator(".cell").nth(3).click();
  const chosen = await picker(page).evaluate((el) => el.current);
  await page.locator("#f-touch").check();
  expect(await picker(page).evaluate((el) => el.current)).toBe(chosen);
});
