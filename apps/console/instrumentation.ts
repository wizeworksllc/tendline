// PLAT-11: traces and metrics to the collector, scrubbed of client data.
// Off unless OTEL_EXPORTER_OTLP_ENDPOINT is set.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { startNextTelemetry } = await import("@tendline/telemetry/next");
  startNextTelemetry("tendline-console");
}
