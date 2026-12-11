import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// The same "@/..." shortcut tsconfig.json gives Next, so tests load app files as the app does.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
});
