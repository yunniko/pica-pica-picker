// Playwright tests for <pica-pica-picker>: keyboard paths, events, options and layout.
import { test, expect } from "./helpers/test.mjs";
import { P, openFixture, mount, events, shadow, cells, collectWarnings } from "./helpers/picker.mjs";

test.beforeEach(async ({ page }) => {
  await openFixture(page);
});

test.describe("swatch ids", () => {
  test("events carry hex, id and paletteId; free colours have null ids", async ({ page }) => {
    await mount(page, {}, { palettes: "dup" });
    await shadow(page, '.cell[aria-label^="02"]').click();
    let [ev] = (await events(page, "preview")).slice(-1);
    expect(ev.detail).toEqual({ hex: "#FF0000", id: "b", paletteId: "dup" });
    await shadow(page, "[data-act=ok]").click();
    [ev] = (await events(page, "commit")).slice(-1);
    expect(ev.detail).toEqual({ hex: "#FF0000", id: "b", paletteId: "dup" });
    await shadow(page, "[data-act=tab-all]").click();
    await shadow(page, ".hex").fill("#123456");
    [ev] = (await events(page, "preview")).slice(-1);
    expect(ev.detail).toEqual({ hex: "#123456", id: null, paletteId: null });
  });

  test("two swatches with the same colour stay separate (selected + in use by id)", async ({ page }) => {
    await mount(page, {}, { palettes: "dup", inUse: ["a"] });
    await shadow(page, '.cell[aria-label^="02"]').click();
    await expect(shadow(page, ".cell.sel")).toHaveCount(1);
    await expect(shadow(page, ".cell.sel")).toHaveAttribute("aria-label", /^02/);
    await expect(shadow(page, ".cell.inuse")).toHaveCount(1);
    await expect(shadow(page, ".cell.inuse")).toHaveAttribute("aria-label", /^01/);
  });

  test("id defaults to the hex", async ({ page }) => {
    await mount(page, {}, { palettes: "PICO8" });
    await shadow(page, '.cell[aria-label^="Red"]').click();
    const [ev] = (await events(page, "preview")).slice(-1);
    expect(ev.detail).toEqual({ hex: "#FF004D", id: "#FF004D", paletteId: "pico8" });
  });

  test("inusechange sends ids", async ({ page }) => {
    await mount(page, {}, { palettes: "dup" });
    await shadow(page, '.cell[aria-label^="10"]').click({ button: "right" });
    const [ev] = await events(page, "inusechange");
    expect(ev.detail).toMatchObject({ id: "c", paletteId: "dup", inUse: true, all: [{ id: "c", paletteId: "dup" }] });
  });

  test("selectedId opens with that swatch selected and scrolled to the centre", async ({ page }) => {
    await mount(page, {}, { palettes: "big640", selectedId: "S500" });
    await expect(shadow(page, ".cell.sel")).toHaveAttribute("aria-label", /^0501/);
    // The scroll runs on the next frame: poll until the selected cell sits near the grid's centre.
    const offCentre = () =>
      page.evaluate(() => {
        const root = document.getElementById("p").shadowRoot,
          grid = root.querySelector(".grid"),
          cell = root.querySelector(".cell.sel");
        const g = grid.getBoundingClientRect(),
          c = cell.getBoundingClientRect();
        return Math.abs((c.top + c.bottom) / 2 - (g.top + g.bottom) / 2) / g.height;
      });
    await expect.poll(offCentre).toBeLessThan(0.25);
  });
});

test.describe("touch size", () => {
  test("every control is at least 44 × 44 px", async ({ page }) => {
    await mount(page, { touch: "" }, { palettes: "dup" });
    for (const view of ["sw", "all"]) {
      // eslint-disable-next-line playwright/no-conditional-in-test -- the same check over both views
      if (view === "all") await shadow(page, "[data-act=tab-all]").click();
      const small = await page.evaluate(() => {
        const root = document.getElementById("p").shadowRoot;
        return [...root.querySelectorAll("button:not([hidden]), input, .cell, .track, .sv")]
          .filter((el) => el.offsetParent !== null && !el.closest(".track:not(.hue) ~ *") && !el.matches("input[type=range]"))
          .map((el) => {
            const r = el.getBoundingClientRect();
            return { cls: el.className, w: Math.round(r.width), h: Math.round(r.height) };
          })
          .filter((r) => r.w < 44 || r.h < 44);
      });
      expect(small, view).toEqual([]);
    }
  });
  test("size comes from a CSS variable", async ({ page }) => {
    await mount(page, { touch: "", style: "--ppp-touch-size:52px" }, { palettes: "dup" });
    const h = await shadow(page, ".cell")
      .first()
      .evaluate((el) => el.getBoundingClientRect().height);
    expect(Math.round(h)).toBe(52);
  });
});

test.describe("keyboard", () => {
  test("colour field: arrows 1%, Shift+arrows 10%", async ({ page }) => {
    await mount(page, { current: "#808080" }, {});
    await shadow(page, "[data-act=tab-all]").click();
    const sv = shadow(page, ".sv");
    await sv.focus();
    const now = () => sv.getAttribute("aria-valuenow");
    await page.keyboard.press("ArrowRight");
    expect(await now()).toBe("1");
    await page.keyboard.press("Shift+ArrowRight");
    expect(await now()).toBe("11");
    await expect(sv).toHaveAttribute("role", "slider");
  });
  test("hue bar and sliders: arrows, Home, End", async ({ page }) => {
    await mount(page, { current: "#FF0000" }, {});
    await shadow(page, "[data-act=tab-all]").click();
    const hue = shadow(page, ".huein");
    await hue.focus();
    await page.keyboard.press("End");
    await expect(hue).toHaveValue("359");
    await page.keyboard.press("Home");
    await expect(hue).toHaveValue("0");
    const r = shadow(page, '.sr[data-i="0"]');
    await r.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(r).toHaveValue("254");
  });
  test("swatch grid: one tab stop, arrows move, Enter picks", async ({ page }) => {
    await mount(page, {}, { palettes: "dup" });
    expect(await shadow(page, '.cell[tabindex="0"]').count()).toBe(1);
    await shadow(page, '.cell[tabindex="0"]').focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    const [ev] = (await events(page, "preview")).slice(-1);
    expect(ev.detail.id).toBe("b");
    expect(await shadow(page, '.cell[tabindex="0"]').count()).toBe(1);
    await expect(shadow(page, ".grid")).toHaveAttribute("role", "listbox");
  });
  test("Escape triggers cancel", async ({ page }) => {
    await mount(page, { current: "#00FF00" }, { palettes: "dup" });
    await shadow(page, ".cell").first().click();
    await page.keyboard.press("Escape");
    const [ev] = await events(page, "cancel");
    expect(ev.detail.hex).toBe("#00FF00");
  });
});

test.describe("confirm off (pick at once)", () => {
  test("no OK/Cancel; a swatch commits at once", async ({ page }) => {
    await mount(page, { confirm: "false" }, { palettes: "dup" });
    await expect(shadow(page, "[data-act=ok]")).toHaveCount(0);
    await shadow(page, ".cell").nth(2).click();
    expect((await events(page, "commit")).map((e) => e.detail.id)).toEqual(["c"]);
  });
  test("a drag commits once, on release", async ({ page }) => {
    await mount(page, { confirm: "false" }, {});
    await shadow(page, "[data-act=tab-all]").click();
    const box = await shadow(page, ".sv").boundingBox();
    await page.mouse.move(box.x + 10, box.y + 10);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) {
      await page.mouse.move(box.x + 10 + i * 15, box.y + 10 + i * 5);
      // eslint-disable-next-line playwright/no-wait-for-timeout -- real time between moves, so each lands in its own frame
      await page.waitForTimeout(20);
    }
    expect(await events(page, "commit")).toHaveLength(0);
    await page.mouse.up();
    expect(await events(page, "commit")).toHaveLength(1);
    expect((await events(page, "preview")).length).toBeGreaterThan(1);
  });
  test("a mouse drag along the hue slider follows the pointer and commits once (D021)", async ({ page }) => {
    await mount(page, { confirm: "false", current: "#CC3333" }, {});
    await shadow(page, "[data-act=tab-all]").click();
    const box = await shadow(page, ".track.hue").boundingBox();
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width / 4, y);
    await page.mouse.down();
    await page.mouse.move(box.x + (box.width * 3) / 4, y, { steps: 5 });
    await page.mouse.up();
    await expect(shadow(page, ".huein")).toHaveValue(String(Math.round(359 * 0.75)));
    await expect(shadow(page, ".huein")).toBeFocused();
    expect(await events(page, "commit")).toHaveLength(1);
  });
  test("keyboard steps commit on key release", async ({ page }) => {
    await mount(page, { confirm: "false" }, {});
    await shadow(page, "[data-act=tab-all]").click();
    await shadow(page, ".sv").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    expect(await events(page, "commit")).toHaveLength(2);
  });
});

test.describe("search", () => {
  test("matches name and code; digits ignore leading zeros; case and spaces ignored", async ({ page }) => {
    await mount(page, {}, { palettes: "dup" });
    const count = () => shadow(page, ".count").innerText();
    await shadow(page, ".q").fill("1");
    expect(await count()).toBe("2/5"); // '1' finds code 01 (leading zero ignored) and 10
    await shadow(page, ".q").fill("99");
    expect(await count()).toBe("1/5");
    await shadow(page, ".q").fill("  RED ");
    expect(await count()).toBe("2/5");
    await shadow(page, ".q").fill("x7");
    expect(await count()).toBe("1/5");
  });
});

test.describe("marks and order", () => {
  test("chosen ticks do not move the grid", async ({ page }) => {
    await mount(page, {}, { palettes: "BASIC" });
    const order = () => cells(page, "bg");
    const before = await order();
    expect(before.length).toBeGreaterThan(10);
    await page.evaluate(() => {
      document.getElementById("p").chosen = ["#DC143C", "#000000"];
    });
    expect(await shadow(page, ".cell.chosen").count()).toBe(2);
    expect(await order()).toEqual(before);
  });
  test("default sort is the palette order; custom comparators work", async ({ page }) => {
    await mount(page, {}, { palettes: "dup" });
    const order = async () =>
      (await cells(page, "code")).map((code) => ({ "01": "a", "02": "b", 10: "c", X7: "d", "0099": "e" })[code]).join("");
    expect(await order()).toBe("abcde");
    await page.evaluate(() => {
      document.getElementById("p").sortOptions = ["default", { id: "rev", label: "Z", compare: (a, b) => b.index - a.index }];
    });
    await shadow(page, "[data-key=rev]").click();
    expect(await order()).toBe("edcba");
  });
});

test.describe("similar", () => {
  test("fade keeps swatches in place, dimmed", async ({ page }) => {
    await mount(page, { "similar-mode": "fade", current: "#FF0000" }, { palettes: "dup" });
    await shadow(page, "[data-act=sim][data-key=hue]").click();
    expect(await shadow(page, ".cell").count()).toBe(5); // all stay in the grid
    expect(await shadow(page, ".cell.fade").count()).toBe(3);
  });
  test("bands replace the tolerance slider; greyChroma decides what is grey", async ({ page }) => {
    await mount(
      page,
      { current: "#808080" },
      { palettes: "dup", similarBands: { lightness: 0.5, hue: 20, saturation: 0.05 }, greyChroma: 0.03 }
    );
    await expect(shadow(page, ".tol")).toHaveCount(0);
    await shadow(page, "[data-act=sim][data-key=hue]").click();
    await expect(shadow(page, ".count")).toHaveText("2/5"); // the two greys
  });
});

test.describe("options", () => {
  test("strings replace visible and ARIA text", async ({ page }) => {
    await mount(page, {}, { palettes: "dup", strings: { ok: "Použít", search: "Hledat", count: "{0} z {1}" } });
    await expect(shadow(page, ".ok")).toContainText("Použít");
    await expect(shadow(page, ".q")).toHaveAttribute("placeholder", "Hledat");
    await expect(shadow(page, ".count")).toHaveText("5 z 5");
  });
  test("each slider label is its own string; the packed 0.8 form still works and warns", async ({ page }) => {
    const labels = () => shadow(page, ".sr").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
    await mount(page, { only: "rgb" }, { strings: { ch_rgb_g: "Vert" } });
    expect(await labels()).toEqual(["Red", "Vert", "Blue"]);
    const warnings = collectWarnings(page);
    await mount(page, { only: "rgb" }, { strings: { ch_rgb: "R1|G1|B1" } });
    expect(await labels()).toEqual(["R1", "G1", "B1"]);
    expect(warnings.join(" ")).toContain("ch_rgb_r");
  });
  test("show-compare, show-tabs, model-options, name-source", async ({ page }) => {
    await mount(page, { "show-compare": "false", "show-tabs": "false", palette: "dup" }, { palettes: "dup,PICO8" });
    await expect(shadow(page, ".chip")).toHaveCount(0);
    await expect(shadow(page, ".deltas")).toHaveCount(0);
    await expect(shadow(page, ".tabs")).toHaveCount(0);
    await expect(shadow(page, ".count")).toHaveText("5/5");
    await mount(page, { only: "all", "model-options": "rgb lab", "name-source": "none", current: "#123456" }, {});
    await expect(shadow(page, "[data-act=model]")).toHaveCount(2);
    await expect(shadow(page, ".cname")).toHaveText("");
    await mount(page, { only: "all", "model-options": "none" }, {});
    await expect(shadow(page, ".slider")).toHaveCount(0);
  });
  test("eyedropper button only with the attribute", async ({ page }) => {
    await mount(page, {}, {});
    await expect(shadow(page, "[data-act=eyedropper]")).toHaveCount(0);
    await mount(page, { eyedropper: "" }, {});
    await shadow(page, "[data-act=eyedropper]").click();
    expect(await events(page, "eyedropper")).toHaveLength(1);
  });
});

test.describe("layout", () => {
  test("size never changes with selection, search or filters", async ({ page }) => {
    await mount(page, {}, { palettes: "big640" });
    const h = () => page.locator(P).evaluate((el) => el.getBoundingClientRect().height);
    const h0 = await h();
    await shadow(page, ".cell").nth(5).click();
    await shadow(page, ".q").fill("zzzz");
    expect(await h()).toBe(h0);
    await shadow(page, ".q").fill("");
    await shadow(page, "[data-act=sim][data-key=light]").click();
    await shadow(page, ".cell").nth(30).hover();
    expect(await h()).toBe(h0);
  });
});

test.describe("performance", () => {
  test("3000 swatches: typing in search stays fast and cells are reused", async ({ page }, testInfo) => {
    await mount(page, {}, { palettes: "big3000" });
    const before = await page.evaluate(() => {
      window.__cells = new Set(document.getElementById("p").shadowRoot.querySelectorAll(".cell"));
      return window.__cells.size;
    });
    expect(before).toBeGreaterThan(0);
    expect(before).toBeLessThan(3000); // windowed: only the rows in view have a cell
    const ms = await page.evaluate(async () => {
      const el = document.getElementById("p"),
        q = el.shadowRoot.querySelector(".q");
      const t0 = performance.now();
      for (const v of ["1", "12", "123", "12", "1", ""]) {
        q.value = v;
        q.dispatchEvent(new Event("input", { bubbles: true }));
      }
      return (performance.now() - t0) / 6;
    });
    // time is recorded, not asserted (D018): the counts below are what the windowed grid guarantees
    testInfo.annotations.push({ type: "ms per keystroke", description: ms.toFixed(1) });
    // back at the empty query, every cell on screen is one that was there before: pooled, not rebuilt
    const reused = await page.evaluate(() =>
      [...document.getElementById("p").shadowRoot.querySelectorAll(".cell")].every((c) => window.__cells.has(c))
    );
    expect(reused).toBe(true);
  });
});

test.describe("performance at 10,000 swatches (D012, D018)", () => {
  test("node count and the work of a sort or an option change follow the window, not the palette", async ({ page }, testInfo) => {
    await mount(page, {}, { palettes: "big10000" });
    const r = await page.evaluate(async () => {
      const el = document.getElementById("p"),
        sr = el.shadowRoot,
        frame = window.nextFrame;
      let n = 0;
      const mo = new MutationObserver((l) => (n += l.length));
      mo.observe(sr, { subtree: true, childList: true, attributes: true, characterData: true });
      const sorts = [],
        ms = [];
      for (const b of sr.querySelectorAll("[data-act=sort]")) {
        n = 0;
        const t = performance.now();
        b.click();
        el.getBoundingClientRect();
        ms.push(performance.now() - t);
        await frame();
        sorts.push(n);
      }
      n = 0;
      el.heading = "Threads";
      await frame();
      const option = n;
      mo.disconnect();
      return { sorts, ms, option, nodes: sr.querySelectorAll("*").length, cells: sr.querySelectorAll(".cell").length };
    });
    testInfo.annotations.push({ type: "ms per sort", description: r.ms.map((x) => x.toFixed(0)).join(", ") });
    // measured 2026-12-04: 303 nodes, 168 cells, 1,000–1,320 mutations per sort, 28 per option change
    expect(r.nodes).toBeLessThan(400);
    for (const m of r.sorts) expect(m).toBeLessThan(r.cells * 10);
    expect(r.option).toBeLessThan(60);
  });

  test("pickers that are removed are collected", async ({ page, browserName }) => {
    // eslint-disable-next-line playwright/no-skipped-test -- heap measurement needs the Chromium DevTools protocol
    test.skip(browserName !== "chromium", "Chromium only");
    const cdp = await page.context().newCDPSession(page);
    const heap = async () => {
      await cdp.send("HeapProfiler.collectGarbage");
      await cdp.send("HeapProfiler.collectGarbage");
      return (await cdp.send("Runtime.getHeapUsage")).usedSize / 1e6;
    };
    const cycle = (n) =>
      page.evaluate(async (n) => {
        const frame = window.nextFrame;
        for (let i = 0; i < n; i++) {
          const el = document.createElement("pica-pica-picker");
          el.palettes = [window.palettes.big(10000)];
          document.body.appendChild(el);
          await frame();
          el.shadowRoot.querySelector("[data-act=tab-mixer]").click();
          await frame();
          el.shadowRoot.querySelectorAll("[data-act=sort]")[2].click();
          await frame();
          el.remove();
          await frame();
        }
      }, n);
    await cycle(3); // first use builds the shared tables (names, gamut)
    const before = await heap();
    await cycle(10);
    // measured 2026-12-04: no growth over ten cycles; one retained picker would be several MB
    expect(await heap()).toBeLessThan(before + 1);
  });
});

test.describe("mixer add-on", () => {
  test("tab appears and picking works", async ({ page }) => {
    await mount(page, {}, {});
    await shadow(page, "[data-act=tab-mixer]").click();
    const box = await shadow(page, ".mx-field").boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    const [ev] = (await events(page, "preview")).slice(-1);
    expect(ev.detail.id).toBeNull();
    expect(ev.detail.hex).toMatch(/^#[0-9A-F]{6}$/);
  });
});

test.describe("slider flood", () => {
  test("a burst of slider input applies once per frame with the last value", async ({ page }) => {
    await mount(page, { only: "rgb" }, {});
    const r = await page.evaluate(async () => {
      const el = document.getElementById("p"),
        sr = el.shadowRoot.querySelector('.sr[data-i="0"]');
      window.events = [];
      for (let i = 0; i < 200; i++) {
        sr.value = String(i);
        sr.dispatchEvent(new Event("input", { bubbles: true })); // as a real input event does
      }
      await window.nextFrame();
      return { previews: window.events.filter((e) => e.type === "preview").length, hex: el.selected.hex };
    });
    expect(r.previews).toBe(1);
    expect(r.hex.slice(1, 3)).toBe("C7"); // 199
  });
  test("a redraw between a slider move and its frame keeps the person's value", async ({ page }) => {
    await mount(page, { only: "rgb" }, {});
    const hex = await page.evaluate(async () => {
      const el = document.getElementById("p"),
        sr = el.shadowRoot.querySelector('.sr[data-i="0"]');
      sr.value = "17";
      sr.dispatchEvent(new Event("input", { bubbles: true }));
      el.inUse = []; // a value redraw, which writes the state back into the sliders, before the frame runs
      await el.updateComplete;
      await window.nextFrame();
      return el.selected.hex;
    });
    expect(hex.slice(1, 3)).toBe("11"); // 17
  });
});

test.describe("mixer corners and locks", () => {
  const openMixer = async (page, attrs = {}) => {
    await mount(page, attrs, {});
    await shadow(page, "[data-act=tab-mixer]").click();
    return shadow(page, ".mx-field").boundingBox();
  };
  test("dragging a corner handle reshapes and fires cornerschange", async ({ page }) => {
    const box = await openMixer(page, { current: "#E34234" });
    await expect(shadow(page, ".mx-h")).toHaveCount(3);
    const h = await shadow(page, ".mx-h").nth(1).boundingBox();
    const cx = box.x + box.width / 2,
      cy = box.y + box.height / 2;
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
    await page.mouse.down();
    await page.mouse.move(cx + (h.x + h.width / 2 - cx) * 0.5, cy + (h.y + h.height / 2 - cy) * 0.5, { steps: 5 });
    await page.mouse.up();
    const ev = (await events(page, "cornerschange")).slice(-1)[0];
    expect(ev).toBeTruthy();
    expect(ev.detail.corners[1].r).toBeLessThan(0.7);
  });
  // Down, move and then `end` in one task, so no animation frame runs between the move and the end.
  // Returns the last cornerschange radius of corner 1 (it starts at 1).
  const dragInOneTask = async (page, end) => {
    const box = await openMixer(page, { current: "#E34234" });
    const h = await shadow(page, ".mx-h").nth(1).boundingBox();
    const at = { x: h.x + h.width / 2, y: h.y + h.height / 2 },
      mid = { x: (at.x + box.x + box.width / 2) / 2, y: (at.y + box.y + box.height / 2) / 2 };
    return page.evaluate(
      ([at, mid, end]) => {
        const f = document.getElementById("p").shadowRoot.querySelector(".mx-field");
        const ev = (type, p) =>
          f.dispatchEvent(new PointerEvent(type, { pointerId: 7, isPrimary: true, bubbles: true, clientX: p.x, clientY: p.y }));
        ev("pointerdown", at);
        ev("pointermove", mid);
        ev(end, mid);
        const last = window.events.filter((e) => e.type === "cornerschange").pop();
        return last && last.detail.corners[1].r;
      },
      [at, mid, end]
    );
  };
  test("a release before the next frame still applies the last corner move", async ({ page }) => {
    expect(await dragInOneTask(page, "pointerup")).toBeLessThan(0.7);
  });
  test("a cancelled drag drops its queued corner move", async ({ page }) => {
    expect(await dragInOneTask(page, "pointercancel")).toBeGreaterThan(0.9);
  });
  test("lock corners hides the handles", async ({ page }) => {
    await openMixer(page, { "lock-corners": "" });
    await expect(shadow(page, ".mx-h")).toHaveCount(0);
  });
  test("lock position: outside colours do not turn the shape; marker is hollow; lightness follows", async ({ page }) => {
    await openMixer(page, { "lock-position": "", current: "#E34234" });
    const rot = () => shadow(page, ".mx-shape").evaluate((el) => el.style.transform);
    const before = await rot();
    await page.evaluate(() => {
      document.getElementById("p").current = "#C0FFEE";
    });
    expect(await rot()).toBe(before);
    await expect(shadow(page, ".mx-mark")).toHaveClass(/free/);
    const pct = await shadow(page, ".mx-l").evaluate((el) => el.parentElement.parentElement.querySelector(".mono").textContent);
    expect(pct).toBe("95%");
  });
});

test.describe("review: units and code ranking", () => {
  const greys = [
    {
      id: "greys",
      name: "Greys",
      swatches: [
        ["#808080", "A"],
        ["#6E6E6E", "B"],
        ["#999999", "C"],
        ["#5A5A5A", "D"],
      ].map(([hex, name]) => ({ id: name, name, hex })),
    },
  ];
  const visibleNames = (page) => cells(page);
  test('similarUnits="okhsl" measures corrected lightness, not OKLab L', async ({ page }) => {
    await mount(page, { current: "#808080" }, { palettes: greys, similarBands: { lightness: 0.065 } });
    await shadow(page, "[data-act=sim][data-key=light]").click();
    expect(await visibleNames(page)).toEqual(["A", "B"]); // OKLab: |0.538 − 0.600| < 0.065
    await mount(page, { current: "#808080", "similar-units": "okhsl" }, { palettes: greys, similarBands: { lightness: 0.065 } });
    await shadow(page, "[data-act=sim][data-key=light]").click();
    expect(await visibleNames(page)).toEqual(["A"]); // OKHSL: |0.465 − 0.536| > 0.065
  });
  test("similarTest hook decides, with OKHSL values passed in", async ({ page }) => {
    await page.evaluate(() => {
      window.__calls = [];
    });
    await mount(page, { current: "#808080" }, { palettes: greys });
    await page.evaluate(() => {
      document.getElementById("p").similarTest = (ref, sw, f) => {
        window.__calls.push([ref.okhsl.l, sw.okhsl.l, f.lightness, f.hue]);
        return sw.name !== "C";
      };
    });
    await shadow(page, "[data-act=sim][data-key=light]").click();
    expect(await visibleNames(page)).toEqual(["A", "B", "D"]);
    const call = await page.evaluate(() => window.__calls[0]);
    expect(call[0]).toBeCloseTo(0.5357, 3);
    expect(call[2]).toBe(true);
    expect(call[3]).toBe(false);
  });
  test("search ranks exact code, then code prefix, then the rest", async ({ page }) => {
    const codes = ["3801", "151", "150", "601", "0100", "01"];
    await mount(
      page,
      {},
      {
        palettes: [
          {
            id: "dmc",
            name: "DMC",
            swatches: codes.map((code, i) => ({ id: code, code, name: "N" + code, hex: "#" + (0x102030 + i * 0x111111).toString(16) })),
          },
        ],
      }
    );
    await shadow(page, ".q").fill("01");
    expect(await visibleNames(page)).toEqual(["N01", "N151", "N150", "N0100", "N3801", "N601"]);
  });
});

test.describe("remembering sort and similar", () => {
  const greys = [
    {
      id: "greys",
      name: "Greys",
      swatches: [
        ["#808080", "A"],
        ["#6E6E6E", "B"],
        ["#999999", "C"],
        ["#5A5A5A", "D"],
      ].map(([hex, name]) => ({ id: name, name, hex })),
    },
  ];
  const visible = (page) => cells(page);
  test("default-similar and default-tolerance set the starting buttons", async ({ page }) => {
    await mount(page, { current: "#808080", "default-similar": "light", "default-tolerance": "7" }, { palettes: greys });
    await expect(shadow(page, "[data-act=sim][data-key=light]")).toHaveAttribute("aria-pressed", "true");
    await expect(shadow(page, "[data-act=sim][data-key=hue]")).toHaveAttribute("aria-pressed", "false");
    expect(await visible(page)).toEqual(["A", "B"]); // ±0.07 OKLab L around 0.600
    expect(await page.locator(P).evaluate((el) => [el.similar, el.tolerance])).toEqual([["light"], 7]);
  });
  test("sortchange and similarchange fire with values the defaults accept", async ({ page }) => {
    await mount(page, { current: "#808080" }, { palettes: greys });
    await shadow(page, "[data-act=sort][data-key=light]").click();
    await shadow(page, "[data-act=sort][data-key=light]").click();
    expect((await events(page, "sortchange")).map((e) => e.detail.sort)).toEqual(["light", "-light"]);
    await shadow(page, "[data-act=sim][data-key=hue]").click();
    await shadow(page, "[data-act=sim][data-key=light]").click();
    await shadow(page, "[data-act=sim][data-key=hue]").click();
    expect((await events(page, "similarchange")).map((e) => e.detail.similar)).toEqual([["hue"], ["hue", "light"], ["light"]]);
    await shadow(page, "[data-act=clear]").click();
    expect((await events(page, "similarchange")).slice(-1)[0].detail).toEqual({ similar: [], tolerance: 15 });
  });
  test("round trip: saved values restore the same view", async ({ page }) => {
    await mount(page, { current: "#808080" }, { palettes: greys });
    await shadow(page, "[data-act=sort][data-key=light]").click();
    await shadow(page, "[data-act=sort][data-key=light]").click();
    await shadow(page, "[data-act=sim][data-key=light]").click();
    const before = await visible(page);
    const saved = await page.locator(P).evaluate((el) => ({ sort: el.sort, similar: el.similar.join(" "), tol: String(el.tolerance) }));
    await mount(
      page,
      { current: "#808080", "default-sort": saved.sort, "default-similar": saved.similar, "default-tolerance": saved.tol },
      { palettes: greys }
    );
    expect(await visible(page)).toEqual(before);
  });
});

test.describe("open-source review fixes (2026-12-03)", () => {
  test("properties set before the element upgrades are applied, not shadowed", async ({ page }) => {
    const r = await page.evaluate(() => {
      // an element inside a template's inert content is not upgraded yet
      const tpl = document.createElement("template");
      tpl.innerHTML = "<pica-pica-picker></pica-pica-picker>";
      const raw = tpl.content.firstElementChild;
      raw.palettes = [window.palettes.dup];
      raw.confirm = false;
      raw.current = "#0000FF";
      document.getElementById("host").replaceChildren(raw); // adopted and connected: upgrades now
      return {
        pal: raw.palettes[0].id,
        confirm: raw.confirm,
        current: raw.current,
        ownPal: Object.prototype.hasOwnProperty.call(raw, "palettes"),
      };
    });
    expect(r).toEqual({ pal: "dup", confirm: false, current: "#0000FF", ownPal: false });
  });

  test("moving the element keeps the committed colour, sort and similar choices", async ({ page }) => {
    await mount(page, { current: "#FF0000", confirm: "false" }, { palettes: "dup" });
    await shadow(page, '.cell[aria-label^="10"]').click();
    await shadow(page, '[data-act="sort"][data-key="light"]').click();
    const before = await page.evaluate(() => {
      const el = document.getElementById("p");
      return { cur: el.current, sort: el.sort };
    });
    const after = await page.evaluate(() => {
      const el = document.getElementById("p");
      const host = el.parentNode;
      host.removeChild(el);
      host.appendChild(el);
      return { cur: el.current, sort: el.sort };
    });
    expect(before.cur).toBe("#0000FF");
    expect(after).toEqual(before);
  });

  test("selectedId does not snap back over a committed free colour when palettes change", async ({ page }) => {
    await mount(page, { "selected-id": "a", confirm: "false" }, { palettes: "dup" });
    expect(await page.evaluate(() => document.getElementById("p").current)).toBe("#FF0000");
    await page.evaluate(() => {
      const el = document.getElementById("p");
      el.current = "#123456";
      el.palettes = [window.palettes.dup];
    });
    expect(await page.evaluate(() => document.getElementById("p").current)).toBe("#123456");
  });

  test("a mutated palette shows its new swatches when assigned again", async ({ page }) => {
    await mount(page, {}, { palettes: "dup" });
    const n = await page.evaluate(async () => {
      const el = document.getElementById("p"),
        pals = el.palettes;
      pals[0].swatches.push({ id: "z", name: "Green", hex: "#00FF00", code: "77" });
      el.palettes = pals;
      await el.updateComplete;
      return el.shadowRoot.querySelectorAll(".cell").length;
    });
    expect(n).toBe(6);
    await page.evaluate(() => window.palettes.dup.swatches.pop());
  });

  test("Escape in the search field clears it and does not cancel", async ({ page }) => {
    await mount(page, {}, { palettes: "dup" });
    const q = shadow(page, "input.q");
    await q.fill("red");
    await q.press("Escape");
    await expect(q).toHaveValue("");
    expect(await events(page, "cancel")).toEqual([]);
    await q.press("Escape");
    expect((await events(page, "cancel")).length).toBe(1);
  });

  test('touch="false" and the string "false" as a property both mean off', async ({ page }) => {
    await mount(page, { touch: "false" }, { confirm: "false" });
    const r = await page.evaluate(() => {
      const el = document.getElementById("p");
      return {
        confirm: el.confirm,
        ok: !!el.shadowRoot.querySelector("[data-act=ok]"),
        ctrl: getComputedStyle(el).getPropertyValue("--ctrl").trim(),
      };
    });
    expect(r.confirm).toBe(false);
    expect(r.ok).toBe(false);
    expect(r.ctrl).not.toContain("touch");
  });

  test('grey-chroma="0" is honoured', async ({ page }) => {
    await mount(page, { "grey-chroma": "0" }, {});
    expect(await page.evaluate(() => document.getElementById("p").greyChroma)).toBe(0);
  });

  test("cancel() during a drag stops the release from committing", async ({ page }) => {
    await mount(page, { only: "rgb", confirm: "false" }, {});
    const commits = await page.evaluate(async () => {
      const el = document.getElementById("p"),
        sr = el.shadowRoot.querySelector('.sr[data-i="0"]');
      window.events = [];
      sr.value = "10";
      sr.dispatchEvent(new Event("input", { bubbles: true }));
      await window.nextFrame();
      el.cancel();
      sr.dispatchEvent(new Event("change", { bubbles: true }));
      return window.events.filter((e) => e.type === "commit").length;
    });
    expect(commits).toBe(0);
  });

  test("Mixer lightness to black and back keeps the hue", async ({ page }) => {
    await mount(page, { current: "#E34234" }, {});
    await shadow(page, "[data-act=tab-mixer]").click();
    const r = await page.evaluate(async () => {
      const el = document.getElementById("p"),
        l = el.shadowRoot.querySelector(".mx-l");
      const frame = window.nextFrame;
      const start = l.value;
      for (const v of ["0", start]) {
        l.value = v;
        l.dispatchEvent(new Event("input", { bubbles: true }));
        await frame();
      }
      const [r, g, b] = el.selected.hex
        .slice(1)
        .match(/../g)
        .map((x) => parseInt(x, 16));
      return { chroma: Math.max(r, g, b) - Math.min(r, g, b) };
    });
    expect(r.chroma).toBeGreaterThan(60);
  });
});

test.describe("full-evaluation fixes (2026-12-04)", () => {
  test("writing back the committed colour keeps the swatch that was picked", async ({ page }) => {
    await mount(page, { confirm: "false" }, { palettes: "dup" });
    await shadow(page, '.cell[aria-label^="02"]').click(); // Red B, same hex as Red A
    const r = await page.evaluate(() => {
      const el = document.getElementById("p");
      // eslint-disable-next-line no-self-assign -- a framework echoing the value back is the case under test
      el.current = el.current;
      return el.selected;
    });
    expect(r).toEqual({ hex: "#FF0000", id: "b", paletteId: "dup" });
  });

  test("setting current to a swatch colour selects that swatch, as the attribute does at start", async ({ page }) => {
    await mount(page, { current: "#0000FF", confirm: "false" }, { palettes: "dup" });
    const r = await page.evaluate(() => {
      const el = document.getElementById("p");
      const atStart = el.selected;
      el.current = "#808080";
      return { atStart, set: el.selected };
    });
    expect(r.atStart).toEqual({ hex: "#0000FF", id: "c", paletteId: "dup" });
    expect(r.set).toEqual({ hex: "#808080", id: "d", paletteId: "dup" });
  });

  test("an empty numeric attribute falls back to the default", async ({ page }) => {
    await mount(page, { "grey-chroma": "", "default-tolerance": " " });
    const r = await page.evaluate(() => {
      const el = document.getElementById("p");
      return { grey: el.greyChroma, tol: el.tolerance };
    });
    expect(r).toEqual({ grey: 0.03, tol: 15 });
  });

  test("with confirm off, a swatch pick previews before it commits", async ({ page }) => {
    await mount(page, { confirm: "false" }, { palettes: "dup" });
    await shadow(page, '.cell[aria-label^="10"]').click();
    const ev = (await events(page)).filter((e) => e.type === "preview" || e.type === "commit");
    expect(ev.map((e) => e.type)).toEqual(["preview", "commit"]);
    expect(ev[0].detail).toEqual(ev[1].detail);
  });

  test("a field drag frame queued before removal does nothing after it", async ({ page }) => {
    await mount(page, { confirm: "false" });
    await shadow(page, "[data-act=tab-all]").click();
    const box = await shadow(page, ".sv").boundingBox();
    await page.mouse.move(box.x + 10, box.y + 10);
    await page.mouse.down();
    const r = await page.evaluate(async () => {
      const el = document.getElementById("p");
      const sv = el.shadowRoot.querySelector(".sv");
      const r = sv.getBoundingClientRect();
      sv.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: r.x + 60, clientY: r.y + 40, pointerId: 1 }));
      el.remove(); // the frame is still queued
      const n = window.events.length;
      await new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)));
      return window.events.length - n;
    });
    await page.mouse.up();
    expect(r).toBe(0);
  });

  test("a three-digit hex is accepted on Enter", async ({ page }) => {
    await mount(page, { confirm: "false" });
    await shadow(page, "[data-act=tab-all]").click();
    const hex = shadow(page, ".hex");
    await hex.fill("#abc");
    await hex.press("Enter");
    expect(await page.evaluate(() => document.getElementById("p").current)).toBe("#AABBCC");
  });

  test("a real colour never shows the Lab out-of-gamut flag, and a Lab nudge and back returns it", async ({ page }) => {
    // #000011's rounded Lab converts back slightly outside sRGB
    await mount(page, { current: "#000011", "default-model": "lab" });
    await shadow(page, "[data-act=tab-all]").click();
    await expect(shadow(page, ".gamut")).toHaveClass(/invisible/);
    const L = shadow(page, '.sr[data-i="0"]');
    await L.focus();
    await L.press("ArrowRight");
    await L.press("ArrowLeft");
    await page.evaluate(() => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f))));
    expect(await page.evaluate(() => document.getElementById("p").selected.hex)).toBe("#000011");
    await expect(shadow(page, ".gamut")).toHaveClass(/invisible/);
  });

  test("a Lab nudge and back keeps the swatch identity", async ({ page }) => {
    await mount(page, { "default-model": "lab" }, { palettes: "dup" });
    await shadow(page, '.cell[aria-label^="02"]').click();
    await shadow(page, "[data-act=tab-all]").click();
    const L = shadow(page, '.sr[data-i="0"]');
    await L.focus();
    await L.press("ArrowRight");
    await L.press("ArrowLeft");
    await page.evaluate(() => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f))));
    expect(await page.evaluate(() => document.getElementById("p").selected)).toEqual({ hex: "#FF0000", id: "b", paletteId: "dup" });
  });

  test("malformed palettes are skipped with a warning instead of breaking the picker", async ({ page }) => {
    const warnings = collectWarnings(page);
    await mount(page, {});
    const r = await page.evaluate(async () => {
      const el = document.getElementById("p");
      el.palettes = [
        null,
        { id: "x", name: "X", swatches: [null, { hex: "zz" }, { name: "ok", hex: "#123456" }] },
        { id: "y", name: "Y", swatches: "nope" },
      ];
      await el.updateComplete;
      return { cells: el.shadowRoot.querySelectorAll(".cell").length, tabs: el.palettes.length };
    });
    expect(r).toEqual({ cells: 1, tabs: 2 });
    expect(warnings.length).toBeGreaterThanOrEqual(4);
    expect(warnings.every((w) => w.startsWith("<pica-pica-picker>"))).toBe(true);
  });

  test("two palettes with the same id get separate tabs and paletteIds", async ({ page }) => {
    await mount(page, { confirm: "false" });
    const r = await page.evaluate(async () => {
      const el = document.getElementById("p");
      const mk = (hex) => ({ id: "same", name: "Same", swatches: [{ id: "s", name: "S", hex }] });
      el.palettes = [mk("#111111"), mk("#222222")];
      await el.updateComplete;
      const tabs = [...el.shadowRoot.querySelectorAll('[data-act="tab-pal"]')];
      tabs[1].click();
      el.shadowRoot.querySelector(".cell").click();
      return { ids: tabs.map((b) => b.dataset.id), sw: el.selected.paletteId };
    });
    expect(r.ids).toEqual(["same", "same-1"]);
    expect(r.sw).toBe("same-1");
  });

  test("swapping palettes drops a selected swatch id that no longer exists", async ({ page }) => {
    await mount(page, { confirm: "false" }, { palettes: "dup" });
    await shadow(page, '.cell[aria-label^="10"]').click();
    const r = await page.evaluate(() => {
      const el = document.getElementById("p");
      el.palettes = [{ id: "z", name: "Z", swatches: [{ id: "blue2", name: "Blue", hex: "#0000FF" }] }];
      return { sel: el.selected, cur: el.current };
    });
    expect(r.sel).toEqual({ hex: "#0000FF", id: "blue2", paletteId: "z" });
  });
});
