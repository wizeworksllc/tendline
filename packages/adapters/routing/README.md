# Adapter: Road distance

`@tendline/adapter-routing` · Status: **Built**. `valhalla(url)` for the platform's router, `straightLineEstimate()` for local development (marked as an estimate), and `routingFromEnv` to pick one: production refuses to start without `VALHALLA_URL`.

## What it does

`RoutingAdapter` over the self-hosted Valhalla container. Coordinates never leave our network.

| | |
| --- | --- |
| Requirements | PLAT-10 |
| Specified in | [Integrations](../../../docs/03-architecture/integrations.md) |
| Depends on | config (the interface lives here; vendor SDKs live only here) |
| Touches client data | Coordinates only |
| Future repository | tendline-platform |

Rules for every workspace: [Repository layout](../../../docs/03-architecture/repo-layout.md).
