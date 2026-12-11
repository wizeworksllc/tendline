// The worker's entry. Telemetry starts first (PLAT-11), then the loop loads,
// so its http and fetch calls are traced. Without OTEL_EXPORTER_OTLP_ENDPOINT
// nothing is sent.
import { startTelemetry } from "@tendline/telemetry";

startTelemetry({ service: "tendline-worker" });
await import("./loop.ts");
