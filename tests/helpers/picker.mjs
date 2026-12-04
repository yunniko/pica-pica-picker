// Shared locators and actions for the picker fixture page (tests/fixture.html).
export const P = "#p";

/** Open the fixture page and wait until its picker module has loaded. */
export async function openFixture(page) {
  await page.goto("/tests/fixture.html");
  await page.waitForFunction(() => window.ready);
}

/**
 * Mount a fresh picker with attributes and properties. `palettes` may name fixture palettes
 * ("dup", "big40", comma-separated) so that arguments stay serialisable.
 */
export const mount = (page, attrs = {}, props = {}) =>
  page.evaluate(
    ([a, p]) => {
      if (typeof p.palettes === "string")
        p.palettes = p.palettes.split(",").map((n) => (n.startsWith("big") ? window.palettes.big(Number(n.slice(3))) : window.palettes[n]));
      return window.mount(a, p);
    },
    [attrs, props]
  );

/** Events the fixture recorded, optionally of one type. */
export const events = (page, type) => page.evaluate((t) => window.events.filter((e) => !t || e.type === t), type);

/** A locator inside the picker's shadow root. */
export const shadow = (page, sel) => page.locator(P).locator(sel);

/**
 * The rendered grid cells in visual order (aria-posinset), mapped by `pick` (default: the title's
 * last part, the swatch name). Also fails if DOM order differs from visual order (D012).
 */
export const cells = (page, pick = "name") =>
  page.locator(P).evaluate((el, how) => {
    const list = [...el.shadowRoot.querySelectorAll(".cell")];
    const pos = list.map((c) => Number(c.getAttribute("aria-posinset")));
    if (pos.some((p, i) => i > 0 && p <= pos[i - 1])) throw new Error("grid DOM order is not the visual order: " + pos.join());
    return list.map((c) => (how === "code" ? c.title.split(" · ")[0] : how === "bg" ? c.style.background : c.title.split(" · ").pop()));
  }, pick);

/** Run `fn(el, arg)` on the picker in the page. */
export const run = (page, fn, arg) => page.locator(P).evaluate(fn, arg);

/** A custom property's computed value inside the picker, where the accent is set (D010). */
export const token = (page, name) =>
  run(page, (el, n) => getComputedStyle(el.shadowRoot.querySelector(".root")).getPropertyValue(n).trim(), name);

/** Whether the picker has a custom state (theme and touch are states, not reflected attributes; D010). */
export const state = (page, name) => run(page, (el, n) => el.matches(`:state(${n})`), name);

/** Console warnings from now on, collected into the returned array. */
export function collectWarnings(page) {
  const warnings = [];
  page.on("console", (m) => m.type() === "warning" && warnings.push(m.text()));
  return warnings;
}
