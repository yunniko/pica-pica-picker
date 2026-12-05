// 0.9.0 state model (D010) and the non-bubbling cancel (D016): one live value per option, current values that
// behave like `<input>.value`, swatch identity keyed by (paletteId, id), and batched DOM updates.
import { test, expect } from "./helpers/test.mjs";
import { openFixture, mount, shadow, run, collectWarnings } from "./helpers/picker.mjs";

test.beforeEach(async ({ page }) => openFixture(page));

const TWINS = [
  { id: "p1", name: "One", swatches: [{ id: "x", name: "Dark", hex: "#111111" }] },
  { id: "p2", name: "Two", swatches: [{ id: "x", name: "Darker", hex: "#222222" }] },
];

test.describe("one store per option", () => {
  test("an attribute written after its property wins, and removing it restores the default", async ({ page }) => {
    await mount(page);
    const r = await run(page, (el) => {
      el.heading = "From property";
      el.setAttribute("heading", "From attribute");
      const after = el.heading;
      el.removeAttribute("heading");
      return [after, el.heading];
    });
    expect(r).toEqual(["From attribute", null]);
  });

  test("assigning an equal sortOptions keeps the person's sort", async ({ page }) => {
    await mount(page, {}, { palettes: "dup" });
    await shadow(page, '[data-act="sort"][data-key="hue"]').click();
    const chosen = await run(page, (el) => el.sort);
    expect(chosen).not.toBe("default");
    expect(await run(page, (el) => ((el.sortOptions = [...el.sortOptions]), el.sort))).toBe(chosen);
  });

  test("a default-* option moves only a setting nobody has changed", async ({ page }) => {
    await mount(page, {}, { palettes: "dup" });
    await shadow(page, '[data-act="sort"][data-key="hue"]').click();
    const chosen = await run(page, (el) => el.sort);
    const r = await run(page, (el) => {
      el.defaultSort = "name";
      el.defaultTolerance = 30;
      return [el.sort, el.tolerance];
    });
    expect(r).toEqual([chosen, 30]);
  });
});

test.describe("current values", () => {
  test("a default current that matches a swatch shows it selected", async ({ page }) => {
    await mount(page);
    expect(await run(page, (el) => el.selectedId)).not.toBeNull();
    await expect(shadow(page, ".cell.sel")).toHaveCount(1);
  });

  test("assigning current keeps the person's live swatch among equal hexes", async ({ page }) => {
    await mount(page, {}, { palettes: "dup" });
    await shadow(page, '.cell[aria-label^="02"]').click();
    expect(await run(page, (el) => ((el.current = "#FF0000"), [el.selectedId, el.selected.id]))).toEqual(["b", "b"]);
  });

  test("writing the committed colour back keeps its swatch", async ({ page }) => {
    await mount(page, { confirm: "false" }, { palettes: "dup" });
    await shadow(page, '.cell[aria-label^="02"]').click();
    expect(
      await run(page, (el) => {
        const committed = el.current;
        el.current = committed;
        return el.selectedId;
      })
    ).toBe("b");
  });

  test("assigning the same selectedId again reverts the person's pick", async ({ page }) => {
    await mount(page, { confirm: "false" }, { palettes: "dup", selectedId: "a" });
    await shadow(page, '.cell[aria-label^="10"]').click();
    expect(await run(page, (el) => el.selectedId)).toBe("c");
    expect(await run(page, (el) => ((el.selectedId = "a"), [el.selectedId, el.current]))).toEqual(["a", "#FF0000"]);
  });

  test("selectedId wins over current assigned in the same batch, in either order", async ({ page }) => {
    await mount(page, {}, { palettes: "dup" });
    const r = await run(page, async (el) => {
      el.selectedId = "b";
      el.current = "#0000FF";
      await el.updateComplete;
      const first = [el.selectedId, el.current];
      el.current = "#0000FF";
      el.selectedId = "a";
      await el.updateComplete;
      return [first, [el.selectedId, el.current]];
    });
    expect(r).toEqual([
      ["b", "#FF0000"],
      ["a", "#FF0000"],
    ]);
  });

  test("an id no palette has yet applies when its palette arrives", async ({ page }) => {
    await mount(page);
    const r = await run(page, (el) => {
      el.selectedId = "c";
      el.palettes = [window.palettes.dup];
      return [el.selectedId, el.current];
    });
    expect(r).toEqual(["c", "#0000FF"]);
  });

  test("reassigning the applied selectedId does not block a later current", async ({ page }) => {
    await mount(page, {}, { palettes: "dup", selectedId: "a" });
    const r = await run(page, async (el) => {
      await el.updateComplete;
      el.selectedId = "a";
      await el.updateComplete;
      el.current = "#0000FF";
      return el.current;
    });
    expect(r).toBe("#0000FF");
  });

  test("a current assigned after a waiting selectedId wins when the palette arrives", async ({ page }) => {
    await mount(page);
    const r = await run(page, async (el) => {
      el.selectedId = "c";
      await el.updateComplete;
      el.current = "#123456";
      el.palettes = [window.palettes.dup];
      return el.current;
    });
    expect(r).toBe("#123456");
  });

  test("an invalid model is not a host choice: defaultModel still moves it", async ({ page }) => {
    await mount(page);
    const r = await run(page, (el) => {
      el.model = "hsv";
      el.defaultModel = "okhsl";
      return el.model;
    });
    expect(r).toBe("okhsl");
  });

  test("a new defaultPalette shows its swatches, as palette does", async ({ page }) => {
    await mount(page, {}, { palettes: "dup,BASIC" });
    await shadow(page, '[data-act="tab-all"]').click();
    const r = await run(page, async (el) => {
      el.defaultPalette = "basic";
      await el.updateComplete;
      return el.shadowRoot.querySelector('[role="tab"][aria-selected="true"]')?.dataset.act;
    });
    expect(r).toBe("tab-pal");
  });

  test("palette shows a tab without locking it", async ({ page }) => {
    await mount(page, {}, { palettes: "dup,BASIC", palette: "dup" });
    await shadow(page, '[data-act="tab-pal"][data-id="basic"]').click();
    expect(await run(page, (el) => el.palette)).toBe("basic");
    expect(await run(page, (el) => ((el.palette = "dup"), el.palette))).toBe("dup");
  });

  test("assigning current fires nothing; updateComplete resolves with the DOM in step", async ({ page }) => {
    await mount(page, {}, { palettes: "dup" });
    const r = await run(page, async (el) => {
      window.events = [];
      el.current = "#0000FF";
      await el.updateComplete;
      return [window.events.length, el.shadowRoot.querySelector(".cell.sel")?.title];
    });
    expect(r).toEqual([0, "10 · Blue"]);
  });
});

test.describe("palettes and marks", () => {
  test("palettes = [] shows none; null brings back the built-ins", async ({ page }) => {
    await mount(page);
    const r = await run(page, async (el) => {
      el.palettes = [];
      await el.updateComplete;
      const none = [el.palettes.length, el.shadowRoot.querySelectorAll(".cell").length];
      el.palettes = null;
      await el.updateComplete;
      return [none, el.palettes.length];
    });
    expect(r).toEqual([[0, 0], 3]);
  });

  test("an in-use mark with a paletteId marks that palette's swatch only", async ({ page }) => {
    await mount(page, { "in-use-mode": "show" });
    const r = await run(
      page,
      async (el, twins) => {
        el.palettes = twins;
        el.inUse = [{ id: "x", paletteId: "p2" }];
        el.palette = "p1";
        await el.updateComplete;
        const one = el.shadowRoot.querySelectorAll(".cell.inuse").length;
        el.palette = "p2";
        await el.updateComplete;
        return [one, el.shadowRoot.querySelectorAll(".cell.inuse").length];
      },
      TWINS
    );
    expect(r).toEqual([0, 1]);
  });
});

test("a Mixer of another protocol is refused with a warning", async ({ page }) => {
  const warnings = collectWarnings(page);
  await mount(page);
  await page.evaluate(async () =>
    (await import(/* not a module of the suite */ "/src/view/" + "context.js")).registerMixer({ protocol: 999 })
  );
  expect(warnings.join("\n")).toMatch(/protocol/);
});

test("cancel does not bubble out of the picker", async ({ page }) => {
  await mount(page);
  const r = await run(page, (el) => {
    let outside = 0,
      own = 0;
    document.addEventListener("cancel", () => outside++);
    el.addEventListener("cancel", () => own++);
    el.cancel();
    return [own, outside];
  });
  expect(r).toEqual([1, 0]);
});
