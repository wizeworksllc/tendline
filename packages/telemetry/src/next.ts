// PLAT-11 for the Next.js apps: call from instrumentation.ts. Next.js makes its
// own spans for each page, route and fetch once a tracer is registered. It does
// not send the trace on to the API, so the undici instrumentation (Node's
// fetch, through diagnostics channels: no loader hook) adds traceparent to each
// call. The page and the API's work are then one trace. Off unless
// OTEL_EXPORTER_OTLP_ENDPOINT is set.

import { registerInstrumentations } from "@opentelemetry/instrumentation";
import { UndiciInstrumentation } from "@opentelemetry/instrumentation-undici";
import { startProviders, telemetryOn } from "./providers.ts";

export function startNextTelemetry(service: string, env: NodeJS.ProcessEnv = process.env): void {
  if (!telemetryOn(env)) return;
  const { tracerProvider, meterProvider } = startProviders(service, env);
  registerInstrumentations({ tracerProvider, meterProvider, instrumentations: [new UndiciInstrumentation()] });
}
