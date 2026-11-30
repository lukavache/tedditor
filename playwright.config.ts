import { defineConfig, devices } from '@playwright/test';

/**
 * Set PW_CHANNEL=chrome or PW_CHANNEL=msedge to run against an installed browser
 * instead of Playwright's bundled Chromium.
 */
const channel = process.env.PW_CHANNEL as 'chrome' | 'msedge' | undefined;

/** Visual tests compare pixels against per-platform baselines; `pnpm test:visual` opts in. */
const visual = process.env.PW_VISUAL === '1';

/** Chromium's sandbox cannot run as root, which is the default inside the Playwright image. */
const isRoot = process.getuid?.() === 0;

export default defineConfig({
  testDir: './e2e',
  testIgnore: visual ? [] : ['**/visual.spec.ts'],
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  expect: {
    toHaveScreenshot: {
      animations: 'disabled',
      caret: 'hide',
      maxDiffPixelRatio: 0.001,
    },
  },
  use: {
    baseURL: 'http://127.0.0.1:5173',
    trace: 'on-first-retry',
    launchOptions: isRoot ? { args: ['--no-sandbox'] } : undefined,
  },
  webServer: {
    command: 'pnpm --filter @tadditor/playground dev:test',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], ...(channel ? { channel } : {}) },
    },
  ],
});
