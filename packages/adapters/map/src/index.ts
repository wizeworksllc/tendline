// Map display (Q-26, D-47). The page asks for a map with pins; this adapter
// decides which library draws it and where the map pictures (tiles) come from.
// Today: MapLibre GL, with tiles from one style address set by MAP_STYLE_URL.
// Production points it at our own tiles (a Protomaps PMTiles file in our
// storage), so no third party sees where staff look. Local development, which
// holds only made-up data, uses OpenFreeMap's free public tiles.
//
// To change the library, rewrite pin-map.tsx behind the same props. To change
// the tiles, change MAP_STYLE_URL. Nothing outside this package names either.

/** One pin. `id` is what the page gets back when a pin is chosen. */
export interface MapPin {
  id: string;
  lat: number;
  lng: number;
}

/** Where the map pictures come from: a MapLibre style document. */
export interface MapTiles {
  styleUrl: string;
  /** A credit beside OSM_CREDIT, for tiles whose licence asks for one more (MAP_ATTRIBUTION). */
  attribution?: string;
}

/**
 * REQUIRED, never remove: every map picture, road mile and address point in
 * Tendline comes from OpenStreetMap data, and its licence (ODbL) requires this
 * credit on every map. It is in the code, not a setting, so no environment can
 * leave it out. packages/adapters/map/test/map.test.ts fails without it.
 */
export const OSM_CREDIT = '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">&copy; OpenStreetMap contributors</a>';

/** The credits in the map's corner: always OSM_CREDIT, then the tiles' own, if any. */
export function mapCredits(tiles: MapTiles): string[] {
  return tiles.attribution ? [OSM_CREDIT, tiles.attribution] : [OSM_CREDIT];
}

/** LOCAL DEVELOPMENT ONLY: OpenFreeMap's public tiles. Made-up data only ever looks at them. */
export const OPEN_FREE_MAP: MapTiles = { styleUrl: "https://tiles.openfreemap.org/styles/positron" };

/**
 * The tiles to use, from the environment. MAP_STYLE_URL wins; production has no
 * fallback and gets null, so the page says the map is not set up rather than
 * sending staff's map views to a public service.
 */
export function tilesFromEnv(env: Record<string, string | undefined>): MapTiles | null {
  if (env.MAP_STYLE_URL) {
    return env.MAP_ATTRIBUTION ? { styleUrl: env.MAP_STYLE_URL, attribution: env.MAP_ATTRIBUTION } : { styleUrl: env.MAP_STYLE_URL };
  }
  return env.NODE_ENV === "production" ? null : OPEN_FREE_MAP;
}

/** The smallest box around every pin, as [west, south, east, north]; null when there are none. */
export function boundsOf(pins: readonly MapPin[]): [number, number, number, number] | null {
  if (!pins.length) return null;
  let w = Infinity;
  let s = Infinity;
  let e = -Infinity;
  let n = -Infinity;
  for (const p of pins) {
    w = Math.min(w, p.lng);
    e = Math.max(e, p.lng);
    s = Math.min(s, p.lat);
    n = Math.max(n, p.lat);
  }
  return [w, s, e, n];
}

/** The way to a facility in an outside map app. Only for a facility, which is a business: a client's home address never leaves the platform. */
export const facilityMapHref = (address: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;
