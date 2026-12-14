# Adapter: Map display

`@tendline/adapter-map` · Status: **Built**. `PinMap` draws pins on a map with MapLibre GL. `tilesFromEnv` picks the tiles: `MAP_STYLE_URL` when set, OpenFreeMap's public tiles in local development, and nothing in production until `MAP_STYLE_URL` is set (the page then says the map is not set up).

## What it does

| | |
| --- | --- |
| Requirements | VISIT-01 (Visits: Map), PLAT-10 |
| Used by | Staff: Visits: Map. Consultant app: the small map on a client and on a facility session (`cooperative`, so a scrolling page is not trapped) |
| Decision | D-47 |
| Specified in | [Integrations](../../../docs/03-architecture/integrations.md) |
| Touches client data | No. Pins are drawn in the browser; tile requests carry only the map area shown |
| Future repository | tendline-platform |

## Swapping it

- Another library: rewrite `src/pin-map.tsx` behind the same `PinMapProps`. No page changes.
- Other tiles: set `MAP_STYLE_URL` to any MapLibre style document. A style that reads `pmtiles://` addresses works too, so one PMTiles file in our own storage is enough.

Only this package imports `maplibre-gl` or `pmtiles` (ESLint refuses them anywhere else).

Rules for every workspace: [Repository layout](../../../docs/03-architecture/repo-layout.md).
