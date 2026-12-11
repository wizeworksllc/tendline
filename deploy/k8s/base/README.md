# App manifests

One folder per app (`api`, `worker`, `staff`, `field`, `portal`, `site`, `console`, `www`), plus `namespace/`: the network rules every app namespace starts with.

Every app's pods carry two labels the network rules depend on:

| Label | Values |
| --- | --- |
| `app.kubernetes.io/name` | the app's folder name |
| `tendline.app/role` | `front` (staff, field, portal, site, console, www), `api`, `worker`, or `migrate` (the migration Job) |

Every app's container names its port `http`, and its Service listens on port 80. The API also names its internal port `internal` (`INTERNAL_PORT`, 4001) and its Service listens on 4001 for it; only Caddy reaches it. Caddy's routing table (`deploy/k8s/platform/<cluster>/routes.caddy`) relies on all of these. The API runs with `API_HOST=0.0.0.0` in the cluster.

## The migration Job

`deploy/k8s/jobs/migrate` is the release's database step, kept out of the overlays because a Job is made new each release. Each environment runs it with `deploy/k8s/overlays/<env>/migrate`, before the apps roll out. The header of `job.yaml` has the commands and the Secret it needs.
