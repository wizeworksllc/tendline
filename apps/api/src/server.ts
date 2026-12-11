// The API's entry. Telemetry starts first (PLAT-11), then the server loads,
// so its http and fetch calls are traced. Without OTEL_EXPORTER_OTLP_ENDPOINT
// nothing is sent.
import { startTelemetry } from "@tendline/telemetry";

startTelemetry({ service: "tendline-api" });
await import("./main.ts");
