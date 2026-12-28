import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type { NextConfig } from "next";

// One .env at the repository root serves every app. Next only reads its own
// folder, and Node refuses --env-file in the NODE_OPTIONS Next passes on.
const rootEnv = resolve(process.cwd(), "../../.env");
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const config: NextConfig = {
  // Each agency is its own address: field.tk.localhost, field.demo.localhost ...
  allowedDevOrigins: ["*.localhost", "*.*.localhost"],
  // Next's floating dev badge covers the sidebar credit and panel buttons.
  // Build errors still open Next's error overlay without it.
  devIndicators: false,
  transpilePackages: ["@tendline/adapter-hud", "@tendline/adapter-map", "@tendline/telemetry", "@tendline/contracts", "@tendline/i18n", "@tendline/ui", "@tendline/domain"],
  // A verification build must never overwrite a running dev server's output.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  // The container image runs .next/standalone: the server and only the files it
  // needs. The repository root is traced so workspace packages are included.
  output: "standalone",
  // REL-02: the build's commit, from the image build. An open page from an older
  // build reloads on its next move instead of failing (version skew).
  deploymentId: process.env.NEXT_DEPLOYMENT_ID || undefined,
  outputFileTracingRoot: resolve(process.cwd(), "../.."),
  // D-89: the page moved. A saved link to the old address still opens.
  redirects: async () => [
    { source: "/clients/:path*", destination: "/individuals/:path*", permanent: true },
    // D-91: Me became Settings, and its lists became places of their own. Calendar events sent before link to the old supervision address.
    { source: "/me/supervision", destination: "/supervision", permanent: true },
    { source: "/me/:path*", destination: "/settings/:path*", permanent: true },
    // D-169: Schedule and Service logs became Visits. What the old address asked comes along.
    { source: "/schedule", has: [{ type: "query", key: "view", value: "month" }], destination: "/visits/month", permanent: true },
    { source: "/schedule", has: [{ type: "query", key: "view", value: "list" }], destination: "/visits", permanent: true },
    { source: "/schedule", destination: "/visits/week", permanent: true },
    { source: "/schedule/:view(week|month|new)", destination: "/visits/:view", permanent: true },
    { source: "/service-logs", has: [{ type: "query", key: "open", value: "(?<visit>[0-9a-fA-F-]{36})" }], destination: "/visits/:visit", permanent: true },
    { source: "/service-logs", destination: "/visits", permanent: true },
    { source: "/service-logs/new", destination: "/visits/new", permanent: true },
    { source: "/visits/:id/change", destination: "/visits/:id/edit", permanent: true },
    { source: "/service-logs/usage/:id", destination: "/visits/usage/:id", permanent: true },
    { source: "/service-logs/:id", destination: "/visits/:id", permanent: true },
    { source: "/visits/:id/service-log", destination: "/visits/:id", permanent: true },
    { source: "/visits/:id/service-log/edit", destination: "/visits/:id", permanent: true },
  ],
};

export default config;
