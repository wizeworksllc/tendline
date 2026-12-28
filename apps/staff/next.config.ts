import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type { NextConfig } from "next";

// One .env at the repository root serves every app. Next only reads its own
// folder, and Node refuses --env-file in the NODE_OPTIONS Next passes on.
const rootEnv = resolve(process.cwd(), "../../.env");
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const config: NextConfig = {
  // Each agency is its own address: app.tk.localhost, app.demo.localhost ...
  allowedDevOrigins: ["*.localhost", "*.*.localhost"],
  // Next's floating dev badge covers the sidebar credit and panel buttons.
  // Build errors still open Next's error overlay without it.
  devIndicators: false,
  transpilePackages: ["@tendline/adapter-hud", "@tendline/adapter-map", "@tendline/telemetry", "@tendline/contracts", "@tendline/domain", "@tendline/i18n", "@tendline/ui"],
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
  // D-89: pages that moved. Bookmarks, old notices and emailed links still open.
  redirects: async () => [
    { source: "/clients/:path*", destination: "/individuals/:path*", permanent: true },
    { source: "/settings/regional-centers/:path*", destination: "/regional-centers/:path*", permanent: true },
    { source: "/settings/facilities/:path*", destination: "/community-partners/:path*", permanent: true },
    // D-169: service logs moved into Visits.
    { source: "/approvals", destination: "/visits/list", permanent: true },
    { source: "/approvals/new", destination: "/visits/new", permanent: true },
    { source: "/visits/:id/move", destination: "/visits/:id/edit", permanent: true },
    { source: "/approvals/usage/:id", destination: "/visits/usage/:id", permanent: true },
    { source: "/approvals/:id", destination: "/visits/:id", permanent: true },
  ],
};

export default config;
