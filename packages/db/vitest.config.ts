import { defineConfig } from "vitest/config";

// Each test file makes its own database and runs every migration into it. On a busy machine that takes longer than the 10-second default.
export default defineConfig({
  test: { hookTimeout: 60_000 },
});
