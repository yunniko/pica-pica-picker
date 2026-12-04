// Playwright `test` and `expect` for every spec: a test fails if any page in its context threw an uncaught error.
import { test as base, expect } from "@playwright/test";

export const test = base.extend({
  page: async ({ page }, use) => {
    /** @type {string[]} */
    const errors = [];
    page.context().on("weberror", (e) => errors.push(String(e.error())));
    await use(page);
    expect(errors, "uncaught page errors").toEqual([]);
  },
});

export { expect };
