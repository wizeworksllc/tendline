import { defineConfig } from "vitest/config";

// Each test file makes its own database and runs every migration into it. On a busy machine that takes longer than the 10-second default.
// A test that renders a PDF can pass 5 seconds when other agents share the machine.
// Four files at a time: with every core making a database at once the disk falls behind, setup times out, and a file that
// times out leaves its database behind.
export default defineConfig({
  test: { setupFiles: ["./test/audit-guard.ts"], hookTimeout: 60_000, testTimeout: 20_000, maxWorkers: 4 },
});
