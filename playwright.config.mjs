// Run: npm run test:e2e:all (one engine after another, as CI does) or npx playwright test --project=chromium.
// PORT picks the fixture server's port (default 4173; 4174 when PPP_DIST=1 runs against dist/, see
// scripts/e2e-dist.mjs, so a running source server is never reused for it). The server listens on 127.0.0.1, so URLs use that address. CHROME_PATH uses an installed Chrome for Chromium.
import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.PORT) || (process.env.PPP_DIST ? 4174 : 4173);

export default defineConfig({
  testDir: "./tests",
  testMatch: "*.spec.mjs",
  timeout: 20000,
  retries: process.env.CI ? 1 : 0, // a retried pass is reported as flaky, not hidden
  use: { baseURL: `http://127.0.0.1:${port}` },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
      },
    },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: {
    command: "node tests/server.mjs",
    url: `http://127.0.0.1:${port}/tests/fixture.html`,
    reuseExistingServer: true,
    env: { PORT: String(port), PPP_DIST: process.env.PPP_DIST ?? "" },
  },
});
