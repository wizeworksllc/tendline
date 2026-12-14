"use client";

// PLAT-10: a small map of one place (a client's home or a facility), drawn in
// the app with our own map adapter. Tile requests carry only the map area shown,
// never the address or a name. No map when the place has no map point yet or
// the environment has no tiles: the address above it still says where to go.
import type { MapPin, MapTiles } from "@tendline/adapter-map";
import { PinMap } from "@tendline/adapter-map/pin-map";
import { MapPin as PinIcon } from "@tendline/ui/icons";

export type Point = { lat: number; lng: number };

/** The one pin to draw, or null when there is nothing to draw it on or with. */
export function placePin(tiles: MapTiles | null, point: Point | null): MapPin | null {
  if (!tiles || !point || !Number.isFinite(point.lat) || !Number.isFinite(point.lng)) return null;
  return { id: "place", lat: point.lat, lng: point.lng };
}

const STREET_ZOOM = 15;

export function PlaceMap({ tiles, point, label }: { tiles: MapTiles | null; point: Point | null; label: string }) {
  const pin = placePin(tiles, point);
  if (!tiles || !pin) return null;
  return (
    <PinMap
      tiles={tiles}
      pins={[pin]}
      home={{ lat: pin.lat, lng: pin.lng, zoom: STREET_ZOOM }}
      cooperative
      label={label}
      className="h-44 w-full overflow-hidden rounded-field"
      renderPin={() => <PinIcon aria-hidden className="size-8 fill-primary text-primary-content drop-shadow" />}
    />
  );
}
