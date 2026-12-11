// PLAT-11 for the Next.js apps: call from instrumentation.ts. Next.js makes its
// own spans for each page, route and fetch once a tracer is registered, so
// nothing is patched here. Off unless OTEL_EXPORTER_OTLP_ENDPOINT is set.

import { startProviders, telemetryOn } from "./providers.ts";

export function startNextTelemetry(service: string, env: NodeJS.ProcessEnv = process.env): void {
  if (!telemetryOn(env)) return;
  startProviders(service, env);
}
