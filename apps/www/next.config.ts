import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type { NextConfig } from "next";

// One .env at the repository root serves every app. Next only reads its own
// folder, and Node refuses --env-file in the NODE_OPTIONS Next passes on.
const rootEnv = resolve(process.cwd(), "../../.env");
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  transpilePackages: ["@tendline/telemetry", "@tendline/contracts", "@tendline/i18n", "@tendline/releases", "@tendline/ui"],
  // MKT-06: photos are served as AVIF or WebP at the size the screen needs.
  // WebP only: encoding AVIF took the pod past its memory limit on dev (OOMKilled).
  images: { formats: ["image/webp"] },
  // A verification build must never overwrite a running dev server's output.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  // The container image runs .next/standalone: the server and only the files it
  // needs. The repository root is traced so workspace packages are included.
  output: "standalone",
  // REL-02: the build's commit, from the image build. An open page from an older
  // build reloads on its next move instead of failing (version skew).
  deploymentId: process.env.NEXT_DEPLOYMENT_ID || undefined,
  outputFileTracingRoot: resolve(process.cwd(), "../.."),
  // The share images read these at build time.
  outputFileTracingIncludes: { "/**": ["./assets/fonts/*.ttf", "./photos/*.jpg"] },
};

export default config;
