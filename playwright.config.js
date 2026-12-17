const { defineConfig } = require("@playwright/test");

const CI = !!process.env.CI;

module.exports = defineConfig({
  testDir: "tests",
  globalSetup: "./tests/support/package-extension.js",
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  workers: CI ? 2 : undefined,
  timeout: 20_000,
  expect: { timeout: 4_000 },
  reporter: CI ? [["github"], ["list"], ["html", { open: "never" }]] : "list",
});
