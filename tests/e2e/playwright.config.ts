// Browser tests against the local dev servers (pnpm dev). They use the
// installed Chrome, so no browser is downloaded. Synthetic data only.
//
//   node G:/code/@wizeworks/agent-queue/run.mjs pnpm --filter @tendline/tests-e2e e2e
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, devices } from "@playwright/test";

const rootEnv = resolve(import.meta.dirname, "../../.env");
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

export default defineConfig({
  testDir: "test",
  // Dev servers compile each page on its first visit.
  timeout: 120_000,
  expect: { timeout: 15_000 },
  workers: 1,
  reporter: [["list"]],
  use: { channel: "chrome", navigationTimeout: 90_000 },
  projects: [
    { name: "sign-in", testMatch: /auth\.setup\.ts/ },
    { name: "desktop", dependencies: ["sign-in"], testIgnore: /auth\.setup\.ts/, use: { viewport: { width: 1440, height: 900 } } },
    { name: "phone", dependencies: ["sign-in"], testIgnore: /auth\.setup\.ts/, use: { ...devices["Pixel 7"], channel: "chrome", viewport: { width: 390, height: 844 } } },
  ],
});
