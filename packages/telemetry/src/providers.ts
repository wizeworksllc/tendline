// The tracer and meter providers every service shares. Both export through
// the scrubbers, so nothing leaves without being cleaned (PLAT-11).

import { context, metrics, propagation, trace } from "@opentelemetry/api";
import { AsyncLocalStorageContextManager } from "@opentelemetry/context-async-hooks";
import { W3CTraceContextPropagator } from "@opentelemetry/core";
import { OTLPMetricExporter } from "@opentelemetry/exporter-metrics-otlp-http";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { MeterProvider, PeriodicExportingMetricReader } from "@opentelemetry/sdk-metrics";
import { BatchSpanProcessor, TracerProvider } from "@opentelemetry/sdk-trace";
import { ScrubbingMetricExporter, ScrubbingSpanExporter } from "./exporters.ts";

export interface Providers {
  tracerProvider: TracerProvider;
  meterProvider: MeterProvider;
  /** Sends what is buffered, then stops. */
  stop(): Promise<void>;
}

/** True when a collector is set. Without one, telemetry stays off: a laptop sends nothing. */
export function telemetryOn(env: NodeJS.ProcessEnv): boolean {
  return Boolean(env.OTEL_EXPORTER_OTLP_ENDPOINT) && env.OTEL_SDK_DISABLED !== "true";
}

/**
 * D-37: the dev WizeLens hub, a second place each span goes, for the HUD.
 * Only in dev (TENDLINE_ENV=dev, TENDLINE_HUD=on), with the hub's address and
 * token. Spans go there through the same scrubber as to the collector.
 */
export function hudExport(env: NodeJS.ProcessEnv): { url: string; token: string } | null {
  if (env.TENDLINE_HUD !== "on" || env.TENDLINE_ENV !== "dev") return null;
  const url = env.TENDLINE_HUD_URL;
  const token = env.TENDLINE_HUD_TOKEN;
  if (!url || !token) return null;
  return { url: `${url.endsWith("/") ? url.slice(0, -1) : url}/v1/traces`, token };
}

/** Registers the global providers. The OTLP exporters read OTEL_EXPORTER_OTLP_ENDPOINT themselves. */
export function startProviders(service: string, env: NodeJS.ProcessEnv): Providers {
  const resource = resourceFromAttributes({
    "service.name": service,
    "service.version": env.TENDLINE_VERSION ?? "dev",
    "deployment.environment.name": env.TENDLINE_ENV ?? "dev",
  });

  context.setGlobalContextManager(new AsyncLocalStorageContextManager().enable());
  propagation.setGlobalPropagator(new W3CTraceContextPropagator());

  const hud = hudExport(env);
  const tracerProvider = new TracerProvider({
    resource,
    spanProcessors: [
      new BatchSpanProcessor({ exporter: new ScrubbingSpanExporter(new OTLPTraceExporter()) }),
      ...(hud
        ? [new BatchSpanProcessor({ exporter: new ScrubbingSpanExporter(new OTLPTraceExporter({ url: hud.url, headers: { Authorization: `Bearer ${hud.token}` } })) })]
        : []),
    ],
  });
  trace.setGlobalTracerProvider(tracerProvider);

  const meterProvider = new MeterProvider({
    resource,
    readers: [new PeriodicExportingMetricReader({ exporter: new ScrubbingMetricExporter(new OTLPMetricExporter()), exportIntervalMillis: 60_000 })],
  });
  metrics.setGlobalMeterProvider(meterProvider);

  let stopped: Promise<void> | null = null;
  const stop = () => (stopped ??= Promise.all([tracerProvider.shutdown(), meterProvider.shutdown()]).then(() => undefined));
  return { tracerProvider, meterProvider, stop };
}
