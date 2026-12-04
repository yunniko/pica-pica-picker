// Runs the e2e suite against the built bundle (D013): the fixture server redirects the pages' imports of
// src/index.js and src/mixer.js to dist/*.min.js. Arguments go to Playwright (e.g. --project=firefox).
// Build first: npm run test:e2e:dist does.
import { spawnSync } from "node:child_process";

const args = process.argv.slice(2);
const r = spawnSync("npx", ["playwright", "test", ...(args.length ? args : ["--project=chromium"])], {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: { ...process.env, PPP_DIST: "1" },
});
process.exit(r.status ?? 1);
