// Settings for the tests. "npm test" reads this file.
import { defineConfig } from "@playwright/test";

const PORT = 8104;

export default defineConfig({
  testDir: "tests",
  testMatch: "*.spec.mjs",
  fullyParallel: true, // Tests don't depend on each other, so several run at once.
  forbidOnly: Boolean(process.env.CI), // "test.only" is for trying things out, not for GitHub.
  maxFailures: 10, // One mistake can break everything. Ten failures are enough to see that.
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1200, height: 900 },
    screenshot: "only-on-failure", // Saved in test-results/.
  },
  // Started before the tests and stopped after them. The first time, it downloads Delta Green.
  webServer: {
    command: `node tests/server.mjs ${PORT}`,
    url: `http://localhost:${PORT}/`,
    timeout: 120_000,
  },
});
