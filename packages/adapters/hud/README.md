# Adapter: WizeLens HUD

`@tendline/adapter-hud` · Status: **Built** (dev only, D-37).

## What it does

Shows the WizeLens HUD on dev pages: each request the page makes, with the trace behind it (the app, the API and the database calls), read from the dev hub.

- `hudOn()`: true only with `TENDLINE_ENV=dev` and `TENDLINE_HUD=on`. Each app's root layout asks it on every request, so one image serves every environment.
- `<Hud on={hudOn()} />` (from `@tendline/adapter-hud/hud`): the HUD. Off, it renders nothing and loads nothing.
- `withHudTiming(response)`: each app's `proxy.ts` wraps its answer in it. In dev it adds `Server-Timing: wl-trace;desc="<trace id>"`, so the HUD shows the trace that drew the page, not only the calls made after it loaded.

The HUD reads `/_wizelens` on the page's own address. Caddy sends that path to the dev hub (`deploy/k8s/overlays/dev/hud`), and answers 404 on every other address. The hub asks for its token, so the HUD shows only to a browser that has given it: open `/_wizelens/` on the address once.

The hub holds the same scrubbed spans the collector gets (`packages/telemetry`, `hudExport`). The browser sends the hub nothing: page views, console lines and render stats are off.

| | |
| --- | --- |
| Requirements | PLAT-11 |
| Specified in | [Hosting: the dev HUD](../../../docs/03-architecture/hosting.md#the-dev-hud) |
| Depends on | `@wizeworks/lens-react` (vendor SDKs live only here), `@opentelemetry/api` |
| Touches client data | No: dev holds synthetic data only, and the spans are scrubbed |
