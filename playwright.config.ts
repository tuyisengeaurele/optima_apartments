import { config } from "dotenv";
import { defineConfig, devices } from "@playwright/test";

// Loaded here, not per-spec-file: worker processes inherit process.env from
// this main process at spawn time, so DATABASE_URL etc. reach test files too.
config({ path: ".env.local" });

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  webServer: {
    command: "pnpm start",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    env: { ENABLE_TEST_HOOKS: "true" },
  },
  use: {
    baseURL: "http://localhost:3000",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
