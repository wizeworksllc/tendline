import { describe, expect, it } from "vitest";
import { routingFromEnv, straightLineEstimate, valhalla, type Fetch } from "../src/index.ts";

const a = { lat: 36.73, lng: -119.79 };
const b = { lat: 36.81, lng: -119.79 };

describe("EXP-01 road distance", () => {
  it("estimates locally from the straight line, and says it is an estimate", async () => {
    const d = await straightLineEstimate().roadMiles(a, b);
    expect(d?.estimated).toBe(true);
    // 0.08° of latitude is about 5.5 miles; a third longer by road.
    expect(d!.miles).toBeGreaterThan(7);
    expect(d!.miles).toBeLessThan(7.4);
    // About 7.2 miles at 25 miles an hour.
    expect(d!.minutes).toBe(17);
  });

  it("asks Valhalla for a driving route in miles and minutes", async () => {
    let sent: { url: string; body: Record<string, unknown> } | null = null;
    const fake: Fetch = async (url, init) => {
      sent = { url, body: JSON.parse(String(init.body)) };
      return new Response(JSON.stringify({ trip: { summary: { length: 6.234, time: 731 } } }));
    };
    const d = await valhalla("http://valhalla:8002/", { fetch: fake }).roadMiles(a, b);
    expect(d).toEqual({ miles: 6.2, minutes: 12, estimated: false });
    expect(sent!.url).toBe("http://valhalla:8002/route");
    expect(sent!.body).toMatchObject({ costing: "auto", units: "miles", locations: [{ lat: 36.73, lon: -119.79 }, { lat: 36.81, lon: -119.79 }] });
  });

  it("treats a refusal or a dead router as no route", async () => {
    const refuse: Fetch = async () => new Response("{}", { status: 400 });
    const dead: Fetch = async () => {
      throw new TypeError("fetch failed");
    };
    expect(await valhalla("http://v", { fetch: refuse }).roadMiles(a, b)).toBeNull();
    expect(await valhalla("http://v", { fetch: dead }).roadMiles(a, b)).toBeNull();
  });

  it("refuses to run production without the real router", () => {
    expect(() => routingFromEnv({ NODE_ENV: "production" })).toThrow(/VALHALLA_URL/);
    expect(routingFromEnv({ NODE_ENV: "development" })).toBeTruthy();
  });
});
