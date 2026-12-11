// What a service adds to the span of the request it is handling. Routes are
// templates (/clients/:id), never the path that was called.

import { metrics, SpanStatusCode, trace } from "@opentelemetry/api";

const meter = () => metrics.getMeter("tendline");
let errorCounter: ReturnType<ReturnType<typeof meter>["createCounter"]> | null = null;

/** Names the current request's span after its route, such as "GET /clients/:id". */
export function nameRequest(method: string, route: string): void {
  const span = trace.getActiveSpan();
  if (!span) return;
  span.updateName(`${method} ${route}`);
  span.setAttribute("http.route", route);
}

/**
 * Marks the current span failed and counts the error. Only the error's type is
 * kept: its message can repeat the values that caused it.
 */
export function recordError(error: unknown, where: string): void {
  const type = error instanceof Error ? error.name : typeof error;
  const span = trace.getActiveSpan();
  if (span) {
    span.addEvent("exception", { "exception.type": type });
    span.setStatus({ code: SpanStatusCode.ERROR });
  }
  errorCounter ??= meter().createCounter("tendline.errors", { description: "Errors the service could not handle" });
  errorCounter.add(1, { "error.type": type, "tendline.where": where });
}

/** Runs work inside its own span, such as one worker pass. The span fails if the work throws. */
export async function withSpan<T>(name: string, work: () => Promise<T>): Promise<T> {
  return trace.getTracer("tendline").startActiveSpan(name, async (span) => {
    try {
      return await work();
    } catch (error) {
      recordError(error, name);
      throw error;
    } finally {
      span.end();
    }
  });
}
