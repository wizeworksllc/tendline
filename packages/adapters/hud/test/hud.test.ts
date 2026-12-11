// D-37: the HUD is on in dev only, and names the page's trace there.
import { describe, expect, it } from "vitest";
import { context, trace, TraceFlags } from "@opentelemetry/api";
import { AsyncLocalStorageContextManager } from "@opentelemetry/context-async-hooks";
import { hudOn, hudServerTiming } from "../src/index.ts";

const DEV = { TENDLINE_ENV: "dev", TENDLINE_HUD: "on" };
const TRACE = "0af7651916cd43dd8448eb211c80319c";
context.setGlobalContextManager(new AsyncLocalStorageContextManager().enable());
const inTrace = <T>(fn: () => T) =>
  context.with(trace.setSpanContext(context.active(), { traceId: TRACE, spanId: "b7ad6b7169203331", traceFlags: TraceFlags.SAMPLED }), fn);

describe("D-37 where the HUD shows", () => {
  it("shows in dev when switched on", () => {
    expect(hudOn(DEV)).toBe(true);
  });

  it("never shows in staging or production, or when not switched on", () => {
    expect(hudOn({ TENDLINE_ENV: "staging", TENDLINE_HUD: "on" })).toBe(false);
    expect(hudOn({ TENDLINE_ENV: "prod", TENDLINE_HUD: "on" })).toBe(false);
    expect(hudOn({ TENDLINE_ENV: "dev" })).toBe(false);
    expect(hudOn({})).toBe(false);
  });
});

describe("D-37 the page's trace for the HUD", () => {
  it("names the trace that drew the page, in dev", () => {
    expect(inTrace(() => hudServerTiming(DEV, 1796983390024))).toBe(`wl-trace;desc="${TRACE}", wl-start;desc="1796983390024"`);
  });

  it("says nothing outside dev or outside a trace", () => {
    expect(inTrace(() => hudServerTiming({ TENDLINE_ENV: "prod", TENDLINE_HUD: "on" }))).toBeNull();
    expect(hudServerTiming(DEV)).toBeNull();
  });
});
