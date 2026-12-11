# Platform manifests

What every Tendline cluster runs besides the apps, in namespace `tendline-platform`. Plain manifests and Kustomize; no Helm charts.

| Piece | File | What it does |
| --- | --- | --- |
| Caddy | `base/caddy/` | The edge: reserved IP, TLS, on-demand certificates for agency domains after the API's certificate check, the Coraza firewall (D-30), access logs with no headers and no query strings. Image built from `deploy/images/caddy` |
| Valhalla | `base/valhalla.yaml` | Road distance. Builds California tiles on its first start (30 to 60 minutes), then reuses them |
| Collector | `base/collector/` | OpenTelemetry in, WizeLens out. Drops any attribute that could carry client data or credentials, as a second guard behind the apps' own scrubber |
| Network rules | `base/network-policies.yaml` | Default deny; each piece gets only the paths it needs |

`nonprod/` adds the routing table (`routes.caddy`), the reserved IP, and the cluster name. Production gets its own folder when its cluster exists.

## Hostnames and routing

Caddy asks the API which app serves a host (`GET /route` on the API's internal port, 4001), then sends the request to that app's Service on port 80. The answer comes from the address's kind in `tenant_domains`:

| Kind | App |
| --- | --- |
| `app` | staff |
| `field` | field |
| `portal` | portal |
| `website`, `card` | site |

The console and Tendline's own website have no agency, so their hosts are written in `routes.caddy`: `console.<env>.tendline.app`, and the bare `dev.tendline.app` and `staging.tendline.app` for the website, with `www.` forwarding to each (MKT-01). In nonprod the suffix picks the namespace: `*.dev.tendline.app` is `tendline-dev`, `*.staging.tendline.app` is `tendline-staging`. The browser never reaches the API.

Two Caddy copies share certificates through the `caddy` database (D-33). The `caddy-db-role` Job in `jobs/` makes its login; it is not part of the kustomization.

## Rendering and checking

```bash
kubectl kustomize deploy/k8s/platform/nonprod
kubectl kustomize deploy/k8s/platform/nonprod | kubectl apply --dry-run=server -f -
```

The Caddyfile is checked with the built image:

```bash
docker build -t tendline-caddy:local deploy/images/caddy
docker run --rm -v "$PWD/deploy/k8s/platform/base/caddy/Caddyfile:/etc/caddy/Caddyfile:ro" \
  -v "$PWD/deploy/k8s/platform/nonprod/routes.caddy:/etc/caddy/routes.caddy:ro" \
  tendline-caddy:local caddy validate --config /etc/caddy/Caddyfile
```

## Before it runs

- The Caddy image is pushed to `crtendlinenonprodcus.azurecr.io/tendline-caddy` (the release does this).
- The Secret `wizelens-otlp` (key `INGEST_KEY`, a WizeLens ingest key) exists in `tendline-platform`.
- The Secrets `caddy-db` and `caddy-db-admin` exist in `tendline-platform`, and the `caddy-db-role` Job has run.
- Each app namespace's API runs with `API_HOST=0.0.0.0` and its Service has ports `80` (`http`) and `4001` (`internal`).
