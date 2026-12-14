// PLAT-10: the small map on the client and session screens shows only when the place has a map point and the environment has tiles.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { PlaceMap, placePin } from "@/components/place-map";

const TILES = { styleUrl: "https://tiles.example.test/style.json" };
const POINT = { lat: 36.7377, lng: -119.7871 };

describe("place map", () => {
  it("PLAT-10 draws one pin when there is a point and tiles", () => {
    expect(placePin(TILES, POINT)).toEqual({ id: "place", lat: POINT.lat, lng: POINT.lng });
  });

  it("PLAT-10 shows nothing, not an empty box, when the place has no map point", () => {
    expect(placePin(TILES, null)).toBeNull();
    expect(placePin(TILES, { lat: Number.NaN, lng: POINT.lng })).toBeNull();
    expect(renderToStaticMarkup(<PlaceMap tiles={TILES} point={null} label="Map" />)).toBe("");
  });

  it("PLAT-10 shows nothing when the environment has no tiles", () => {
    expect(placePin(null, POINT)).toBeNull();
    expect(renderToStaticMarkup(<PlaceMap tiles={null} point={POINT} label="Map" />)).toBe("");
  });
});
