// Exporters that scrub before they hand anything on. Wrapping the exporter,
// not a span processor, means every span is scrubbed: ours, the
// instrumentations', and the ones Next.js makes on its own.

import type { ExportResult } from "@opentelemetry/core";
import type { ReadableSpan, SpanExporter } from "@opentelemetry/sdk-trace";
import type { AggregationOption, AggregationTemporality, InstrumentType, PushMetricExporter, ResourceMetrics } from "@opentelemetry/sdk-metrics";
import { scrubAttributes, scrubName } from "./scrub.ts";

/** A copy of the span that is safe to export. The status keeps its code and loses its message. */
export function scrubSpan(span: ReadableSpan): ReadableSpan {
  // The SDK's span keeps its duration and ended flag behind getters on the prototype, so copy onto the same prototype.
  const base = Object.create(Object.getPrototypeOf(span) as object) as ReadableSpan;
  return Object.assign(base, span, {
    name: scrubName(span.name),
    attributes: scrubAttributes(span.attributes),
    events: span.events.map((e) => ({ ...e, name: scrubName(e.name), ...(e.attributes ? { attributes: scrubAttributes(e.attributes) } : {}) })),
    links: span.links.map((l) => ({ ...l, ...(l.attributes ? { attributes: scrubAttributes(l.attributes) } : {}) })),
    status: { code: span.status.code },
  });
}

export class ScrubbingSpanExporter implements SpanExporter {
  private readonly inner: SpanExporter;
  constructor(inner: SpanExporter) {
    this.inner = inner;
  }
  export(spans: ReadableSpan[], done: (result: ExportResult) => void): void {
    this.inner.export(spans.map(scrubSpan), done);
  }
  shutdown(): Promise<void> {
    return this.inner.shutdown();
  }
  forceFlush(): Promise<void> {
    return this.inner.forceFlush?.() ?? Promise.resolve();
  }
}

/** Scrubs every data point's attributes in place: each collection is a fresh object. */
export function scrubMetrics(metrics: ResourceMetrics): ResourceMetrics {
  for (const scope of metrics.scopeMetrics) {
    for (const metric of scope.metrics) {
      for (const point of metric.dataPoints) {
        (point as { attributes: ReturnType<typeof scrubAttributes> }).attributes = scrubAttributes(point.attributes);
      }
    }
  }
  return metrics;
}

export class ScrubbingMetricExporter implements PushMetricExporter {
  readonly selectAggregationTemporality?: (type: InstrumentType) => AggregationTemporality;
  readonly selectAggregation?: (type: InstrumentType) => AggregationOption;
  private readonly inner: PushMetricExporter;
  constructor(inner: PushMetricExporter) {
    this.inner = inner;
    if (inner.selectAggregationTemporality) this.selectAggregationTemporality = inner.selectAggregationTemporality.bind(inner);
    if (inner.selectAggregation) this.selectAggregation = inner.selectAggregation.bind(inner);
  }
  export(metrics: ResourceMetrics, done: (result: ExportResult) => void): void {
    this.inner.export(scrubMetrics(metrics), done);
  }
  forceFlush(): Promise<void> {
    return this.inner.forceFlush();
  }
  shutdown(): Promise<void> {
    return this.inner.shutdown();
  }
}
