// The code people copy must run as pasted: the README's plain-page example and the configurator's output,
// each loaded into a blank page with the CDN served from this checkout. Page errors fail the test (helpers/test.mjs).
import { test, expect } from "./helpers/test.mjs";
import { readFileSync } from "node:fs";
import { DIST_ENTRIES } from "./helpers/dist-entries.mjs";

// The snippets load dist/ bundles. With PPP_DIST=1 (scripts/e2e-dist.mjs) the built dist/ answers; otherwise
// each bundle is answered by its source entry, and the modules that entry imports (which resolve under
// dist/ too) by their sources, so the source run needs no build.
const SOURCE_OF = Object.fromEntries(Object.entries(DIST_ENTRIES).map(([src, dist]) => [dist, src]));
const CDN = /^https:\/\/cdn\.jsdelivr\.net\/npm\/pica-pica-picker@[^/]+\/((?:src|dist)\/.+)$/;
const serveCdnFromCheckout = (page) =>
  page.route(CDN, (route) => {
    let file = route.request().url().match(CDN)[1];
    if (!process.env.PPP_DIST) file = SOURCE_OF[file] ?? file.replace(/^dist\//, "src/");
    route.fulfill({ contentType: "text/javascript", body: readFileSync(new URL("../" + file, import.meta.url)) });
  });

async function runInBlankPage(page, html) {
  await serveCdnFromCheckout(page);
  await page.goto("/tests/blank.html");
  await page.evaluate((h) => {
    document.open();
    document.write(h);
    document.close();
  }, html);
  await page.waitForFunction(() => customElements.get("pica-pica-picker") && document.querySelector("pica-pica-picker")?.shadowRoot);
}

test("the README's plain-page example runs as pasted", async ({ page }) => {
  const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
  const html = readme.match(/```html\n(<pica-pica-picker[\s\S]*?)```/)[1];
  expect(html).toContain("cdn.jsdelivr.net/npm/pica-pica-picker@");
  await runInBlankPage(page, html);
  await page.locator("pica-pica-picker").locator(".cell").first().click();
  await expect(page.locator("#out")).toContainText("#");
});

for (const set of ["threads", "pico8", "custom"])
  test(`the configurator's code for the ${set} palettes runs as pasted`, async ({ page }) => {
    await page.goto("/demo/");
    await page.locator("#f-paletteSet").selectOption(set);
    const code = await page.locator("#out").textContent();
    await runInBlankPage(page, code);
    const n = await page.locator("pica-pica-picker").evaluate((el) => el.palettes.length);
    expect(n).toBeGreaterThan(0);
  });

test("the README and the configurator load the dist/ bundles of the version in package.json", async () => {
  const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
  const conf = readFileSync(new URL("../demo/configurator.js", import.meta.url), "utf8");
  const links = [...readme.matchAll(/pica-pica-picker@([\d.]+)\/(\S*)/g), ...conf.matchAll(/pica-pica-picker@([\d.]+)\/(\S*)/g)];
  expect(links.length).toBeGreaterThan(0);
  for (const [link, v, path] of links) {
    expect(v, link).toBe(version);
    expect(path, link).toMatch(/^dist\//);
  }
});
