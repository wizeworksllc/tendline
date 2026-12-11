// PLAT-11: OpenTelemetry for a plain Node service (the API, the worker). Off
// unless OTEL_EXPORTER_OTLP_ENDPOINT is set. In a cluster it points at the
// collector, which forwards to WizeLens.

import { register } from "node:module";
import { registerInstrumentations } from "@opentelemetry/instrumentation";
import { HttpInstrumentation } from "@opentelemetry/instrumentation-http";
import { UndiciInstrumentation } from "@opentelemetry/instrumentation-undici";
import { startProviders, telemetryOn } from "./providers.ts";

export interface TelemetryOptions {
  /** The service name WizeLens shows, such as "tendline-api". */
  service: string;
  env?: NodeJS.ProcessEnv;
}

export interface Telemetry {
  /** Sends what is buffered, then stops. */
  stop(): Promise<void>;
}

/**
 * Starts telemetry and patches http and fetch, or returns null when no
 * collector is set. Load the service's own modules after this returns (a
 * dynamic import), so the patches reach them.
 */
export function startTelemetry(opts: TelemetryOptions): Telemetry | null {
  const env = opts.env ?? process.env;
  if (!telemetryOn(env)) return null;
  const { tracerProvider, meterProvider, stop } = startProviders(opts.service, env);

  // ESM modules are patched through this loader hook; it must be in place before they load.
  register("@opentelemetry/instrumentation/hook.mjs", import.meta.url);
  registerInstrumentations({
    tracerProvider,
    meterProvider,
    instrumentations: [
      new HttpInstrumentation({
        // Probes every few seconds are noise, not traffic.
        ignoreIncomingRequestHook: (req) => /\/health$/.test((req.url ?? "").split("?")[0]!),
      }),
      new UndiciInstrumentation(),
    ],
  });

  // Flush on a rolling deploy, then exit as Node would have.
  process.once("SIGTERM", () => void stop().finally(() => process.exit(0)));
  return { stop };
}
