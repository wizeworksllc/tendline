# Telemetry

`@tendline/telemetry` · Status: **Built** (PLAT-11). Traces and metrics for every service, scrubbed of client data before export.

## What it does

Every service sends traces and metrics over OTLP/HTTP to the cluster's collector, which forwards them to WizeLens. Before anything leaves a service, the exporters remove:

- headers, cookies and the client's address
- the full URL, its query string and its path (a path can hold a token, such as `/c/<token>`); the route template stays
- an ID, token or date in a path inside a span name: Next.js names a fetch span after its whole URL, so each such part becomes `:id` (`fetch GET http://api/api/v1/public/cards/:id`)
- query text
- an error's message and stack (the type stays)
- any attribute named for a person's details or a secret (`email`, `phone`, `address`, `note`, `token`, ...)
- any value that looks like an email address, a phone number, a social security number, a query string or a bearer token

The collector removes the same keys again as a second guard ([config.yaml](../../deploy/k8s/platform/base/collector/config.yaml)).

Telemetry is off unless `OTEL_EXPORTER_OTLP_ENDPOINT` is set, so a laptop sends nothing. The deploy sets it from the `telemetry-settings` ConfigMap in each overlay, with `TENDLINE_ENV`.

| Use | Call |
| --- | --- |
| A Node service (API, worker) | `startTelemetry({ service })` in the entry file, then `await import("./main.ts")`, so http and fetch are patched before they load |
| A Next.js app | `startNextTelemetry(service)` from `@tendline/telemetry/next` in `instrumentation.ts`. Next.js makes its own spans; the undici instrumentation adds `traceparent` to each call to the API, so a page and its API work are one trace |
| Name a request's span after its route | `nameRequest(method, route)` |
| Mark a failure | `recordError(error, where)`: the type only, and the `tendline.errors` counter |
| Trace a piece of work | `withSpan(name, work)` |
| The dev HUD (D-37) | Nothing to call. In dev, `TENDLINE_HUD=on` with `TENDLINE_HUD_URL` and `TENDLINE_HUD_TOKEN` sends a copy of each scrubbed span to the dev hub (`hudExport`) |

`test/scrub.test.ts` fails if a synthetic client's name, email, phone, address or token reaches an exported span or metric.

| | |
| --- | --- |
| Requirements | PLAT-11 |
| Specified in | [Architecture: logging without leaking client data](../../docs/03-architecture/architecture.md#logging-without-leaking-client-data) |
| Depends on | OpenTelemetry JS 3.x |

Rules for every workspace: [Repository layout](../../docs/03-architecture/repo-layout.md).
