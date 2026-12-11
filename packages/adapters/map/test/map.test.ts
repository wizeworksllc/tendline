import { describe, expect, it } from "vitest";
import { boundsOf, OPEN_FREE_MAP, tilesFromEnv } from "../src/index.ts";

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
