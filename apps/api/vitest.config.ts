import { defineConfig } from "vitest/config";

// Each test file makes its own database and runs every migration into it. On a busy machine that takes longer than the 10-second default.
// A test that renders a PDF can pass 5 seconds when other agents share the machine.
export default defineConfig({
  test: { hookTimeout: 60_000, testTimeout: 20_000 },
});
