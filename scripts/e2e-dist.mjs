// Runs the e2e suite against the built bundle (D013): the fixture server redirects the pages' imports of
// src/index.js and src/mixer.js to dist/*.min.js. Arguments go to Playwright (e.g. --project=firefox).
// Build first: npm run test:e2e:dist does.
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

// Playwright's CLI is run by node itself, with no shell, so arguments with spaces or | pass through intact.
const cli = createRequire(import.meta.url).resolve("@playwright/test/cli");
const args = process.argv.slice(2);
const r = spawnSync(process.execPath, [cli, "test", ...(args.length ? args : ["--project=chromium"])], {
  stdio: "inherit",
  env: { ...process.env, PPP_DIST: "1" },
});
process.exit(r.status ?? 1);
