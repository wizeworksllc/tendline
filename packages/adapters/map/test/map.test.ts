import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { boundsOf, mapCredits, OPEN_FREE_MAP, OSM_CREDIT, tilesFromEnv } from "../src/index.ts";

describe("map tiles (Q-26)", () => {
  it("uses MAP_STYLE_URL when it is set", () => {
    const t = tilesFromEnv({ MAP_STYLE_URL: "https://maps.example.test/style.json", NODE_ENV: "production" });
    expect(t?.styleUrl).toBe("https://maps.example.test/style.json");
  });

  it("falls back to public tiles only outside production", () => {
    expect(tilesFromEnv({ NODE_ENV: "development" })).toEqual(OPEN_FREE_MAP);
    expect(tilesFromEnv({ NODE_ENV: "production" })).toBeNull();
  });

  it("finds the box around every pin", () => {
    expect(boundsOf([])).toBeNull();
    expect(
      boundsOf([
        { id: "a", lat: 36.3, lng: -119.3 },
        { id: "b", lat: 36.8, lng: -119.8 },
      ]),
    ).toEqual([-119.8, 36.3, -119.3, 36.8]);
  });
});

// The OpenStreetMap licence (ODbL) requires this credit on every map. It must
// never depend on a setting.
describe("Q-26: every map credits OpenStreetMap", () => {
  it("names OpenStreetMap and links to its copyright page", () => {
    expect(OSM_CREDIT).toContain("&copy; OpenStreetMap contributors");
    expect(OSM_CREDIT).toContain('href="https://www.openstreetmap.org/copyright"');
  });

  it("puts the credit first for every kind of tiles, with or without MAP_ATTRIBUTION", () => {
    const tiles = [
      OPEN_FREE_MAP,
      tilesFromEnv({ MAP_STYLE_URL: "pmtiles://https://store.example.test/ca.pmtiles", NODE_ENV: "production" }),
      tilesFromEnv({ MAP_STYLE_URL: "https://maps.example.test/style.json", MAP_ATTRIBUTION: "Protomaps", NODE_ENV: "production" }),
    ];
    for (const t of tiles) expect(mapCredits(t!)[0]).toBe(OSM_CREDIT);
    expect(mapCredits(tiles[2]!)).toEqual([OSM_CREDIT, "Protomaps"]);
  });

  it("the map shows those credits, and never turns the credit off", () => {
    const pinMap = readFileSync(new URL("../src/pin-map.tsx", import.meta.url), "utf8");
    expect(pinMap).toContain("customAttribution: mapCredits(tiles)");
    expect(pinMap).not.toMatch(/attributionControl:\s*false/);
  });
});
