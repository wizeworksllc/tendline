# Deploy

Status: **Draft**

| Folder | What it is | Used now |
| --- | --- | --- |
| `compose/` | The whole platform on one machine: Postgres 18, MinIO, Valhalla, Mailpit. Local work and CI. The test suite passing here, with no cloud, is the proof the code is portable (PLAT-10) | Yes |
| `opentofu/bootstrap` | Resource group, state storage, the pipeline identity, role grants, budget. Applied by a person, once per environment set | Nonprod applied |
| `opentofu/azure` | Tendline's own AKS cluster, database server, vault, storage, image registry (D-35) and reserved IP. Applied by the release pipeline | Nonprod applied |
| `images/caddy` | Caddy with the Coraza firewall (D-30) | Built and tested locally |
| `k8s/platform/` | Caddy, the OpenTelemetry collector, Valhalla, NetworkPolicies | Written; checked against the cluster, not deployed |
| `k8s/base/` | One folder of manifests per app | Written; checked against the cluster, not deployed |
| `k8s/overlays/dev`, `staging` | The nonprod cluster, namespaces `tendline-dev` and `tendline-staging`: network rules now, apps as they get images. Synthetic data only | Namespaces exist; apps checked against the cluster, not deployed |
| `images/wizelens-hub` | The WizeLens hub for the dev HUD (D-37) | Built locally; read-only and token checked |
| `k8s/jobs/migrate` | The release's database step: the environment's login, the migrations, the tenant import | Tested locally; checked against the cluster |
| `release/` | The release's steps as scripts, run by `.github/workflows/release.yml` or by hand: Secrets from the vault, images pinned by digest, one-time Jobs, the checks after a rollout | Checked with shellcheck; pinning tested against the cluster |
| `k8s/overlays/prod` | The production cluster, namespace `tendline-prod`. Real client data | Not yet |

Everything Tendline runs on lives here (D-28). The only outside change is DNS for nonprod hostnames under a WizeWorks domain, until `tendline.app` is registered. See [Hosting](../docs/03-architecture/hosting.md) and [Release](../docs/05-delivery/release.md).
