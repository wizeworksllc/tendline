import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type { NextConfig } from "next";

// One .env at the repository root serves every app. Next only reads its own
// folder, and Node refuses --env-file in the NODE_OPTIONS Next passes on.
const rootEnv = resolve(process.cwd(), "../../.env");
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const config: NextConfig = {
  // The console has one address of its own: console.localhost in dev (CONSOLE_HOST).
  allowedDevOrigins: ["*.localhost", "*.*.localhost"],
  // Next's floating dev badge covers the sidebar credit and panel buttons.
  // Build errors still open Next's error overlay without it.
  devIndicators: false,
  transpilePackages: ["@tendline/adapter-hud", "@tendline/telemetry", "@tendline/contracts", "@tendline/i18n", "@tendline/ui"],
  // A verification build must never overwrite a running dev server's output.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  // The container image runs .next/standalone: the server and only the files it
  // needs. The repository root is traced so workspace packages are included.
  output: "standalone",
  // LMS-06: a file of up to 20 MB passes through this app to the API. Next's own limit is
  // 10 MB, and it cuts the rest off without an error.
  experimental: { proxyClientMaxBodySize: "25mb" },
  // REL-02: the build's commit, from the image build. An open page from an older
  // build reloads on its next move instead of failing (version skew).
  deploymentId: process.env.NEXT_DEPLOYMENT_ID || undefined,
  outputFileTracingRoot: resolve(process.cwd(), "../.."),
};

export default config;
