import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: /.*\.e2e\.ts/,
  timeout: 45000,
  workers: 1,
  use: {
    baseURL: process.env.BASE_URL || "http://localhost:3000",
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    },
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  },
  reporter: "list",
});
