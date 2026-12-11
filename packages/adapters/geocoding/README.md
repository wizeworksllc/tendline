# Adapter: Geocoding

`@tendline/adapter-geocoding` · Status: **Built**. `nominatim(url)` for the platform's own Nominatim, `noGeocoder()` for local development (it finds nothing, so new addresses stay without a map point), and `geocodingFromEnv` to pick one: production refuses to start without `NOMINATIM_URL`.

## What it does

`GeocodingAdapter`: a client's or facility's address to a map point, once each time the address changes. The point is what the location check at check-in measures against (VISIT-03, VISIT-10). Nominatim is self-hosted like Valhalla (D-27), so addresses never leave our network. A miss, a refusal or a slow answer is "no point", never an error for the caller.

| | |
| --- | --- |
| Requirements | PLAT-10, VISIT-03, VISIT-10 |
| Specified in | [Integrations](../../../docs/03-architecture/integrations.md) |
| Depends on | config (the interface lives here; vendor SDKs live only here) |
| Touches client data | Yes: addresses |
| Future repository | tendline-platform |

Rules for every workspace: [Repository layout](../../../docs/03-architecture/repo-layout.md).
