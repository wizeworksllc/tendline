// D-37: the WizeLens HUD shows on dev pages only. The layout asks this on
// each request, so one image serves every environment (REL-02).
import { trace } from "@opentelemetry/api";

export function hudOn(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.TENDLINE_HUD === "on" && env.TENDLINE_ENV === "dev";
}

/**
 * The Server-Timing entries that tell the HUD which trace drew this page
 * ("wl-trace", the trace ID, and "wl-start", when the server answered). Null
 * when the HUD is off or no trace is open. Call it inside the request, from
 * the app's proxy.
 */
export function hudServerTiming(env: NodeJS.ProcessEnv = process.env, now = Date.now()): string | null {
  if (!hudOn(env)) return null;
  const traceId = trace.getActiveSpan()?.spanContext().traceId;
  if (!traceId || /^0+$/.test(traceId)) return null;
  return `wl-trace;desc="${traceId}", wl-start;desc="${now}"`;
}

/** The response, with the HUD's Server-Timing added when the HUD is on. */
export function withHudTiming<R extends Response>(res: R): R {
  const timing = hudServerTiming();
  if (timing) res.headers.append("Server-Timing", timing);
  return res;
}
