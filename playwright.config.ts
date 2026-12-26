import { defineConfig } from "@playwright/test";
import { origin } from "./tests/e2e/target";
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  timeout: 75000,
  expect: { timeout: 12000 },
  reporter: "list",
  use: {
    baseURL: origin,
    browserName: "chromium",
    ...(process.platform === "win32" ? { channel: "msedge" } : {}),
    viewport: { width: 1366, height: 920 },
    reducedMotion: "reduce",
    screenshot: "only-on-failure",
  },
});
