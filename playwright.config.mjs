import { defineConfig } from "@playwright/test";

// Test the copy on this computer, or a live one:  BASE_URL=https://... npx playwright test
const live = process.env.BASE_URL;

export default defineConfig({
  testDir: "tests/browser",
  outputDir: "test-results",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  workers: 2,
  reporter: "list",
  use: {
    baseURL: live ?? "http://localhost:8000",
    channel: "chrome", // the Chrome you already have, so nothing extra to download
    launchOptions: { args: ["--enable-unsafe-swiftshader"] }, // lets the map draw without a graphics card
  },
  webServer: live ? undefined : {
    command: "uv run python -m http.server 8000 -d web",
    url: "http://localhost:8000",
    reuseExistingServer: true,
    stderr: "ignore", // the server lists every file it sends
  },
});
