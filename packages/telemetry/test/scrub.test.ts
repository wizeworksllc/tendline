import { SpanStatusCode } from "@opentelemetry/api";
import { AggregationTemporality, InMemoryMetricExporter, MeterProvider, PeriodicExportingMetricReader } from "@opentelemetry/sdk-metrics";
import { InMemorySpanExporter, SimpleSpanProcessor, TracerProvider } from "@opentelemetry/sdk-trace";
import { describe, expect, it } from "vitest";
import { dropsKey, REMOVED, ScrubbingMetricExporter, ScrubbingSpanExporter, scrubAttributes, scrubName } from "../src/index.ts";

// Synthetic client details. None of these may show up in anything exported.
const PRIVATE = ["Marisol Ventana", "marisol.ventana@example.org", "(559) 555-0142", "UCI 7781234", "1420 Alder Lane", "set-password-token-abc", "Bearer abc123"];

function leaks(value: unknown): string[] {
  const text = JSON.stringify(value);
  return PRIVATE.filter((p) => text.includes(p));
}

describe("PLAT-11 scrubbing", () => {
  it("PLAT-11 drops keys that carry headers, URLs, query text, people and errors", () => {
    for (const key of [
      "http.request.header.cookie",
      "http.response.header.set-cookie",
      "url.full",
      "url.query",
      "url.path",
      "http.target",
      "http.url",
      "db.statement",
      "db.query.text",
      "enduser.id",
      "user.email",
      "client.address",
      "exception.message",
      "exception.stacktrace",
      "tendline.client.email",
      "app.note",
      "app.password",
    ]) {
      expect(dropsKey(key), key).toBe(true);
    }
    for (const key of ["http.route", "http.request.method", "http.response.status_code", "service.name", "tendline.tenant_id", "exception.type"]) {
      expect(dropsKey(key), key).toBe(false);
    }
  });

  it("PLAT-11 replaces values that look like contact details or a query string", () => {
    const out = scrubAttributes({
      "http.route": "/clients/:id",
      "tendline.tenant_id": "6a1c3f0e-0000-4000-8000-000000000001",
      "app.label": "marisol.ventana@example.org",
      "app.phone_like": "call (559) 555-0142",
      "app.link": "/set-password?token=set-password-token-abc",
      "app.list": ["fine", "marisol.ventana@example.org"],
      "http.response.status_code": 200,
    });
    expect(out).toEqual({
      "http.route": "/clients/:id",
      "tendline.tenant_id": "6a1c3f0e-0000-4000-8000-000000000001",
      "app.label": REMOVED,
      "app.phone_like": REMOVED,
      "app.link": REMOVED,
      "app.list": ["fine", REMOVED],
      "http.response.status_code": 200,
    });
  });

  it("PLAT-11 cuts the query string off a span name", () => {
    expect(scrubName("GET /api/v1/search?q=Marisol")).toBe("GET /api/v1/search");
    expect(scrubName("fetch marisol.ventana@example.org")).toBe(REMOVED);
    expect(scrubName("GET /clients/:id")).toBe("GET /clients/:id");
  });

  it("PLAT-11 takes IDs and tokens out of the paths in a span name", () => {
    expect(scrubName("fetch GET http://api/api/v1/public/cards/Xk3_9fQ2mZpL7aB1cD4eF6")).toBe("fetch GET http://api/api/v1/public/cards/:id");
    expect(scrubName("fetch GET http://api/api/v1/clients/3f2a9c4e-8b1d-4e5f-9a6b-7c8d9e0f1a2b/contacts")).toBe("fetch GET http://api/api/v1/clients/:id/contacts");
    expect(scrubName("GET /visits/2026-12-11")).toBe("GET /visits/:id");
    expect(scrubName("render route (app) /c/[token]")).toBe("render route (app) /c/[token]");
    expect(scrubName("GET /sign-in")).toBe("GET /sign-in");
    expect(scrubName("fetch GET http://api/api/v1/me/preferences")).toBe("fetch GET http://api/api/v1/me/preferences");
    expect(scrubName("render route (app) /[...slug]")).toBe("render route (app) /[...slug]");
  });

  it("PLAT-11 no client data reaches an exported span", async () => {
    const memory = new InMemorySpanExporter();
    const provider = new TracerProvider({ spanProcessors: [new SimpleSpanProcessor({ exporter: new ScrubbingSpanExporter(memory) })] });
    const span = provider.getTracer("test").startSpan("GET /api/v1/search?q=Marisol Ventana", {
      attributes: {
        "http.route": "/search",
        "url.full": "https://app.tk.example/api/v1/search?q=Marisol Ventana",
        "http.request.header.authorization": "Bearer abc123",
        "db.statement": "select * from clients where name = 'Marisol Ventana'",
        "tendline.client.address": "1420 Alder Lane",
        "app.free_text": "UCI 7781234 and marisol.ventana@example.org",
      },
    });
    span.addEvent("exception", { "exception.type": "PostgresError", "exception.message": "duplicate key (559) 555-0142" });
    span.setStatus({ code: SpanStatusCode.ERROR, message: "Marisol Ventana not found" });
    span.end();
    await provider.forceFlush();

    const [out] = memory.getFinishedSpans();
    expect(out).toBeDefined();
    expect(leaks({ name: out!.name, attributes: out!.attributes, events: out!.events, status: out!.status })).toEqual([]);
    expect(out!.name).toBe("GET /api/v1/search");
    expect(out!.attributes["http.route"]).toBe("/search");
    expect(out!.events[0]!.attributes).toEqual({ "exception.type": "PostgresError" });
    expect(out!.status).toEqual({ code: SpanStatusCode.ERROR });
    // The copy still reads as a finished span.
    expect(out!.ended).toBe(true);
    expect(out!.spanContext().traceId).toMatch(/^[0-9a-f]{32}$/);
    await provider.shutdown();
  });

  it("PLAT-11 no client data reaches an exported metric", async () => {
    const memory = new InMemoryMetricExporter(AggregationTemporality.CUMULATIVE);
    const reader = new PeriodicExportingMetricReader({ exporter: new ScrubbingMetricExporter(memory), exportIntervalMillis: 60_000 });
    const provider = new MeterProvider({ readers: [reader] });
    provider.getMeter("test").createCounter("tendline.errors").add(1, { "http.route": "/clients/:id", "user.email": "marisol.ventana@example.org", "url.query": "q=Marisol Ventana" });
    await reader.forceFlush();

    const exported = memory.getMetrics();
    expect(exported.length).toBeGreaterThan(0);
    expect(leaks(exported.map((m) => m.scopeMetrics.map((s) => s.metrics.map((x) => x.dataPoints.map((p) => p.attributes)))))).toEqual([]);
    const point = exported[0]!.scopeMetrics[0]!.metrics[0]!.dataPoints[0]!;
    expect(point.attributes).toEqual({ "http.route": "/clients/:id" });
    await provider.shutdown();
  });
});
