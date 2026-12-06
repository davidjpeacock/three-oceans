import { defineConfig, devices } from "@playwright/test";

const port = 4173;
const baseURL = `http://127.0.0.1:${port}/`;

// The release gate builds `dist/` once and serves that artifact to Playwright;
// local runs and pull-request CI build first. `PLAYWRIGHT_SKIP_BUILD` serves the
// existing bundle.
const buildStep = process.env.PLAYWRIGHT_SKIP_BUILD ? "" : "npm run build && ";

export default defineConfig({
  testDir: "./test/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  webServer: {
    command: `${buildStep}npm run preview -- --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
