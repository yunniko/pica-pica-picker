// 0.8.0 rendering, theming and keyboard (D012, D015, D016): behaviour 0.7.x did not have.
import { test, expect } from "./helpers/test.mjs";
import { P, openFixture, mount, events, shadow } from "./helpers/picker.mjs";

test.beforeEach(async ({ page }) => openFixture(page));

/** A custom property's computed value inside the picker, where the accent is set (D010). */
const token = (page, name) =>
  page.locator(P).evaluate((el, n) => getComputedStyle(el.shadowRoot.querySelector(".root")).getPropertyValue(n).trim(), name);
/** Whether the picker has a custom state (theme and touch are states, not reflected attributes; D010). */
const state = (page, name) => page.locator(P).evaluate((el, n) => el.matches(`:state(${n})`), name);

test.describe("theme", () => {
  test("auto follows the colour scheme; dark and light fix it; the host sees a state, not an attribute", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await mount(page);
    await expect.poll(() => token(page, "--ppp-bg")).toBe("#FFFFFF");
    await page.emulateMedia({ colorScheme: "dark" });
    await expect.poll(() => token(page, "--ppp-bg")).toBe("#26272D");
    await page.locator(P).evaluate((el) => (el.theme = "light"));
    await expect(page.locator(P)).not.toHaveAttribute("theme");
    expect(await state(page, "light")).toBe(true);
    await expect.poll(() => token(page, "--ppp-bg")).toBe("#FFFFFF");
    await page.emulateMedia({ colorScheme: "light" });
    await page.locator(P).evaluate((el) => el.setAttribute("theme", "dark"));
    expect(await page.locator(P).evaluate((el) => el.theme)).toBe("dark");
    expect(await state(page, "dark")).toBe(true);
    await expect.poll(() => token(page, "--ppp-bg")).toBe("#26272D");
    // the attribute and the property write one value: the last write wins (D010)
    await page.locator(P).evaluate((el) => (el.theme = "light"));
    expect(await page.locator(P).evaluate((el) => [el.theme, el.getAttribute("theme")])).toEqual(["light", "dark"]);
    await page.locator(P).evaluate((el) => el.removeAttribute("theme"));
    expect(await page.locator(P).evaluate((el) => el.theme)).toBe("auto");
    await expect.poll(() => token(page, "--ppp-bg")).toBe("#FFFFFF");
  });

  test("a hex accent gets a readable on-accent colour inside the picker; the host's own inline tokens are left alone", async ({ page }) => {
    await mount(page, { accent: "#FFE000" });
    await expect.poll(() => token(page, "--ppp-on-accent")).toBe("#0B1020");
    await page.locator(P).evaluate((el) => (el.accent = "#1E3A8A"));
    await expect.poll(() => token(page, "--ppp-on-accent")).toBe("#FFFFFF");
    expect(await page.locator(P).evaluate((el) => el.style.getPropertyValue("--ppp-accent"))).toBe("");
    // with no accent option, a token the host sets on the element reaches the picker
    await page.locator(P).evaluate((el) => {
      el.accent = null;
      el.style.setProperty("--ppp-accent", "#123456");
    });
    await expect.poll(() => token(page, "--ppp-accent")).toBe("#123456");
  });

  test("an unknown enum value warns once and behaves as the default", async ({ page }) => {
    const warns = [];
    page.on("console", (m) => m.type() === "warning" && warns.push(m.text()));
    await mount(page, { "similar-mode": "blur" }, { palettes: "dup" });
    await page.locator(P).evaluate((el) => {
      el.similarMode = "blur";
      el.similarMode = "blur";
    });
    expect(warns.filter((w) => w.includes('similar-mode: "blur"'))).toHaveLength(1);
    await shadow(page, "[data-act=sim][data-key=hue]").click();
    expect(await shadow(page, ".cell").count()).toBeGreaterThan(0);
  });

  test("forced colours keep the colour surfaces", async ({ page, browserName }) => {
    // eslint-disable-next-line playwright/no-skipped-test -- the emulation exists in one engine
    test.skip(browserName !== "chromium", "forced-colors emulation is Chromium only");
    await page.emulateMedia({ forcedColors: "active" });
    await mount(page, { current: "#FF0000" }, { palettes: "dup" });
    const bg = await shadow(page, ".cell")
      .first()
      .evaluate((c) => getComputedStyle(c).backgroundColor);
    expect(bg).toBe("rgb(255, 0, 0)");
  });

  for (const [label, attrs, width] of [
    ["", {}, 240],
    [", touch", { touch: "" }, 300],
  ])
    test(`no control overflows at the minimum width (${width}px${label})`, async ({ page }) => {
      await mount(page, attrs, { palettes: "BASIC,PICO8,dup" });
      await page.locator(P).evaluate((el, w) => (el.style.width = w + "px"), width);
      for (const tab of ["[data-act=tab-all]", "[data-act=tab-pal]"]) {
        await shadow(page, tab).first().click();
        const over = await page.locator(P).evaluate((el) => {
          const box = el.getBoundingClientRect();
          return [...el.shadowRoot.querySelectorAll("button, input, .sv, .grid, .count, .cname")]
            .filter((n) => n.getClientRects().length && !n.closest(".strip"))
            .map((n) => [n.className || n.tagName, n.getBoundingClientRect().right - box.right])
            .filter(([, d]) => d > 0.5);
        });
        expect(over).toEqual([]);
      }
      // the footer readouts keep their whole text (they are clipped, not wrapped, when too long)
      await shadow(page, "[data-act=tab-all]").click();
      const clipped = await page
        .locator(P)
        .evaluate((el) =>
          [...el.shadowRoot.querySelectorAll(".deltas span")].filter((s) => s.scrollWidth > s.clientWidth + 0.5).map((s) => s.textContent)
        );
      expect(clipped).toEqual([]);
    });
});

test.describe("keyboard groups", () => {
  test("tabs are one tab stop; arrows move focus without switching; Enter switches", async ({ page }) => {
    await mount(page, {}, { palettes: "BASIC,PICO8" });
    const tabs = shadow(page, '[role="tab"]');
    const stops = await tabs.evaluateAll((ts) => ts.filter((t) => t.tabIndex === 0).length);
    expect(stops).toBe(1);
    const active = shadow(page, '[role="tab"][aria-selected="true"]');
    await active.focus();
    const before = await active.getAttribute("id");
    await page.keyboard.press("ArrowRight");
    const focused = await page.locator(P).evaluate((el) => el.shadowRoot.activeElement.id);
    expect(focused).not.toBe(before);
    await expect(shadow(page, '[role="tab"][aria-selected="true"]')).toHaveAttribute("id", before);
    await page.keyboard.press("Enter");
    await expect(shadow(page, '[role="tab"][aria-selected="true"]')).toHaveAttribute("id", focused);
    const panel = shadow(page, "section[role=tabpanel]:not([hidden])");
    await expect(panel).toHaveAttribute("aria-labelledby", focused);
  });

  test("sort buttons are one tab stop", async ({ page }) => {
    await mount(page, {}, { palettes: "dup" });
    const stops = await shadow(page, "[data-act=sort]").evaluateAll((bs) => bs.filter((b) => b.tabIndex === 0).length);
    expect(stops).toBe(1);
  });

  test("grid cells carry their position in the whole list", async ({ page }) => {
    await mount(page, {}, { palettes: "big3000" });
    const first = shadow(page, ".cell").first();
    await expect(first).toHaveAttribute("aria-setsize", "3000");
    await expect(first).toHaveAttribute("aria-posinset", "1");
  });
});

test.describe("confirm keys", () => {
  /** Mount and open the sliders panel, where the hue bar and hex field live. */
  const sliders = async (page, attrs) => {
    await mount(page, attrs, {});
    await shadow(page, "[data-act=tab-all]").click();
  };
  test("Ctrl+Enter confirms from any control", async ({ page }) => {
    await sliders(page, { current: "#336699" });
    await shadow(page, ".huein").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Control+Enter");
    expect(await events(page, "commit")).toHaveLength(1);
  });

  test("Enter in the hex field confirms; a value that is not a colour stays, flagged, and commits nothing", async ({ page }) => {
    await sliders(page, { current: "#336699" });
    const hex = shadow(page, ".hex");
    await hex.fill("#zz12");
    await hex.press("Enter");
    await expect(hex).toHaveValue("#zz12");
    await expect(hex).toHaveAttribute("aria-invalid", "true");
    await expect(shadow(page, ".cname.err")).toHaveText(/Not a color/);
    expect(await events(page, "commit")).toHaveLength(0);
    await hex.fill("#123");
    await hex.press("Enter");
    await expect(hex).not.toHaveAttribute("aria-invalid", "true");
    const commits = await events(page, "commit");
    expect(commits).toHaveLength(1);
    expect(commits[0].detail.hex).toBe("#112233");
  });

  test("Enter on the swatch already selected confirms it", async ({ page }) => {
    await mount(page, {}, { palettes: "dup" });
    const cell = shadow(page, ".cell").nth(2);
    await cell.click();
    expect(await events(page, "commit")).toHaveLength(0);
    await cell.press("Enter");
    const commits = await events(page, "commit");
    expect(commits).toHaveLength(1);
    expect(commits[0].detail.id).toBe("c");
  });

  test("Escape that cancels is not swallowed, so a host dialog can close too", async ({ page }) => {
    await sliders(page, {});
    await shadow(page, ".huein").focus();
    const prevented = await page.evaluate(
      () =>
        new Promise((res) => {
          document.addEventListener("keydown", (e) => res(e.defaultPrevented), { once: true });
          document
            .getElementById("p")
            .shadowRoot.querySelector(".huein")
            .dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true, cancelable: true }));
        })
    );
    expect(prevented).toBe(false);
    expect(await events(page, "cancel")).toHaveLength(1);
  });
});

test.describe("mixer (0.8.0)", () => {
  const openMixer = async (page, attrs = {}, props = {}) => {
    await mount(page, { current: "#3366CC", ...attrs }, props);
    await shadow(page, "[data-act=tab-mixer]").click();
  };

  test("shape and mix buttons change the view, not the selected colour", async ({ page }) => {
    await openMixer(page);
    for (const sel of ["[data-shape=square]", "[data-mix=paint]", "[data-shape=circle]", "[data-mix=light]"])
      await shadow(page, sel).click();
    expect(await events(page, "preview")).toHaveLength(0);
    expect(await page.locator(P).evaluate((el) => el.selected.hex)).toBe("#3366CC");
    expect((await events(page, "shapechange")).map((e) => e.detail.shape)).toEqual(["square", "circle"]);
  });

  test("a corner handle moves from the keyboard and keeps focus", async ({ page }) => {
    await openMixer(page);
    const h = shadow(page, ".mx-h").nth(1);
    await h.focus();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    const moved = await events(page, "cornerschange");
    expect(moved.length).toBe(2);
    expect(moved[1].detail.corners[1].a).not.toBe(120);
    await expect(h).toBeFocused();
    await expect(h).toHaveAttribute("aria-valuetext", /Hue \d+° from corner 1/);
  });

  test("the lightness slider reads as a percentage; Mixer text comes from strings", async ({ page }) => {
    await openMixer(page, {}, { strings: { mixer_lightness: "Helligkeit", mixer_triangle: "Dreieck" } });
    const l = shadow(page, ".mx-l");
    await expect(l).toHaveAttribute("aria-valuetext", /^\d+%$/);
    await expect(l).toHaveAttribute("aria-label", "Helligkeit");
    await expect(shadow(page, "[data-shape=triangle]")).toHaveAttribute("aria-label", "Dreieck");
  });

  test("Mixer options set while it is open take effect, and touch resizes it", async ({ page }) => {
    await openMixer(page);
    const before = await shadow(page, ".mx-field").evaluate((f) => f.getBoundingClientRect().width);
    await page.locator(P).evaluate((el) => {
      el.shape = "square";
      el.mixMode = "paint";
      el.lockCorners = true;
    });
    await expect(shadow(page, "[data-shape=square]")).toHaveAttribute("aria-pressed", "true");
    await expect(shadow(page, "[data-mix=paint]")).toHaveAttribute("aria-pressed", "true");
    await expect(shadow(page, '[data-lock="corners"]')).toHaveAttribute("aria-pressed", "true");
    await page.locator(P).evaluate((el) => (el.touch = true));
    await expect.poll(() => shadow(page, ".mx-field").evaluate((f) => f.getBoundingClientRect().width)).toBeGreaterThan(before);
  });

  test("shape buttons are one tab stop", async ({ page }) => {
    await openMixer(page);
    const stops = await shadow(page, "[data-shape]").evaluateAll((bs) => bs.filter((b) => b.tabIndex === 0).length);
    expect(stops).toBe(1);
  });
});
