// Run: npm i -D @playwright/test && npx playwright test
// Set CHROME_PATH to use an installed Chrome instead of Playwright's bundled browser.
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 20000,
  use: {
    baseURL: 'http://localhost:4173',
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
  webServer: { command: 'node tests/server.mjs', url: 'http://localhost:4173/tests/fixture.html', reuseExistingServer: true },
});
