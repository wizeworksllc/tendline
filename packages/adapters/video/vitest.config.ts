import { defineConfig } from "vitest/config";

// Each test makes and converts a real video with ffmpeg, which is slow on a small machine such as CI's.
export default defineConfig({
  test: { testTimeout: 60_000 },
});
