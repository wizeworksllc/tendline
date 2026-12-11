import { describe, expect, it } from "vitest";
import { geocodingFromEnv, noGeocoder, nominatim, type Fetch } from "../src/index.ts";

const address = { line: "1200 Fulton St", city: "Fresno", zip: "93721" };

describe("PLAT-10 VISIT-10 geocoding", () => {
  it("asks Nominatim for the structured address in the United States", async () => {
    let sent = "";
    const fake: Fetch = async (url) => {
      sent = url;
      return new Response(JSON.stringify([{ lat: "36.7376541", lon: "-119.7871234" }]));
    };
    expect(await nominatim("http://nominatim:8080/", { fetch: fake }).locate(address)).toEqual({ lat: 36.737654, lng: -119.787123 });
    const url = new URL(sent);
    expect(url.origin + url.pathname).toBe("http://nominatim:8080/search");
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ street: "1200 Fulton St", city: "Fresno", state: "CA", postalcode: "93721", countrycodes: "us", limit: "1" });
  });

  it("treats no match, a refusal or a dead geocoder as no point", async () => {
    const none: Fetch = async () => new Response("[]");
    const refuse: Fetch = async () => new Response("{}", { status: 500 });
    const dead: Fetch = async () => {
      throw new TypeError("fetch failed");
    };
    for (const f of [none, refuse, dead]) expect(await nominatim("http://n", { fetch: f }).locate(address)).toBeNull();
  });

  it("finds nothing in local development, and refuses to run production without the real geocoder", async () => {
    expect(await noGeocoder().locate(address)).toBeNull();
    expect(() => geocodingFromEnv({ NODE_ENV: "production" })).toThrow(/NOMINATIM_URL/);
    expect(await geocodingFromEnv({ NODE_ENV: "development" }).locate(address)).toBeNull();
    expect(await geocodingFromEnv({ NODE_ENV: "production", GEOCODING: "off" }).locate(address)).toBeNull();
  });
});
