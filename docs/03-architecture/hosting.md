# Hosting

Status: **Draft**. Decided in D-28 (own cluster), D-29 (where nonprod lives) and D-30 (firewall). The account that holds production waits on Q-20.

## The short version

Tendline runs on **its own AKS cluster**, not on the WizeWorks cluster in `wize-infrastructure`. Everything it needs (cluster, database server, vault, storage, ingress address) is defined in this repository under `deploy/opentofu`, so the platform can be handed to any owner as one repository plus its runbooks.

| Building block | Tendline |
| --- | --- |
| Container hosting | Tendline's own AKS cluster |
| Edge, TLS, domains | Caddy in the cluster, on a reserved public IP, with on-demand certificates for agency domains |
| Firewall | Coraza with the OWASP Core Rule Set, built into Tendline's Caddy image (D-30) |
| PostgreSQL | Tendline's own Flexible Server, private network access only |
| Object storage | Tendline's own storage account, reachable only from the cluster's network |
| Secrets | Tendline's own Key Vault, read by the deploy pipeline and written into each namespace |
| Infrastructure as code | OpenTofu in `deploy/opentofu` |
| Deploys | GitHub Actions, signed in to Azure by OIDC (no stored keys) |
| Monitoring | An OpenTelemetry collector in the cluster, forwarding scrubbed telemetry to WizeLens |

## Why its own cluster

- **Caddy issues agency certificates by itself.** An agency points its domain at Tendline, and Caddy gets a certificate the first time someone visits. Caddy first asks the API whether the domain is in `tenant_domains` (TEN-02). On the WizeWorks cluster that `ask` endpoint belongs to sparx, so every agency domain had to be added by hand.
- **The WizeWorks cluster is full.** Tendline there would have needed another node (about $166 a month).
- **No shared machines for client data.** The checklist for putting real data on a shared cluster goes away.
- **The same Kubernetes runs on every cloud.** AKS, EKS and GKE all take the same images and manifests; only the OpenTofu module changes.
- **WizeWorks already runs AKS**, so there is nothing new to learn.

## Where it lives

| Environment set | Subscription | Resource groups | Cluster | Namespaces | Data |
| --- | --- | --- | --- | --- | --- |
| `nonprod` | The existing WizeWorks subscription (D-29) | `rg-tendline-nonprod-cus`, `-nodes`, `-tfstate` | `aks-tendline-nonprod-cus`: Free tier, one `Standard_D2ads_v7` node (2 vCPU, 8 GiB) | `tendline-dev`, `tendline-staging` | Synthetic only |
| `prod` | Its own subscription, in the account Q-20 picks | `rg-tendline-prod-<region>` and the same pair | Standard tier (uptime SLA), two nodes | `tendline-prod` | Real client data |

Tendline's pipeline holds rights on its own resource groups only, never on the subscription, so it cannot touch another product in the shared subscription. Nonprod moves to the production subscription later; that move is the same as any other (see [Moving](#moving-to-another-owner-subscription-or-cloud)).

Both clusters:

- Patch themselves (REL-15): patch versions every Sunday and node images every Saturday, 2:00 to 6:00 Pacific. One extra node is added for the upgrade and removed after it.
- Use Entra ID sign-in with Azure RBAC. Local accounts are off, so every `kubectl` session is a named person or the pipeline.
- Enforce NetworkPolicies (Cilium). Every Tendline namespace defaults to deny: only Caddy reaches the apps; only the apps reach the database, storage and the collector.
- Have no node autoscaler. Growing is a deliberate change to the node size.

### Nonprod sizing

Seven apps in two namespaces, one Valhalla shared by both, Caddy and the collector. Requests are set small; the node grows to `Standard_D4ads_v7` (16 GiB) when requests pass 80% of its memory. If memory is short before then, `staff`, `portal` and `console` share one container in nonprod (see [Repository layout](repo-layout.md)).

Nominatim is not run in nonprod at first. The API runs with `GEOCODING=off` there, so an address is not found and the visit is flagged for review (D-27). Production refuses to start without `NOMINATIM_URL`.

### Nonprod cost (estimate; check the first bill)

| Item | About per month |
| --- | --- |
| One `Standard_D2ads_v7` node | $83 |
| Load balancer and reserved IP | $22 |
| Postgres `B_Standard_B1ms`, 32 GB | $13 |
| Storage, vault, OpenTofu state | $3 |
| **Total** | **$121** |

A budget of $150 a month covers the three resource groups. The subscription's owners get an email at 80% of actual spend, and when the month is forecast to pass $150.

## Edge, TLS and firewall

- Caddy runs as a Deployment behind a `LoadBalancer` Service on a **reserved static IP**, so DNS never points at an address Azure has given away.
- DNS records are **DNS-only** (not proxied). A proxied record means the proxy decrypts the traffic, and that needs its own BAA.
- Every hostname gets its certificate on its first HTTPS visit, after the `ask` check. A stranger who points a domain at the IP gets nothing.
- The API answers two questions for Caddy on its **internal port** (`INTERNAL_PORT`, 4001), which a NetworkPolicy opens to Caddy only (TEN-02):
  - `GET /tls-ask?domain=<host>`: 200 only when the host is in `tenant_domains`, connected (`verified_at` set, see below), and its agency is `onboarding` or `active`. A suspended or closed agency gets no new certificate.
  - `GET /route` (host in `X-Forwarded-Host`): 200 with `X-Tendline-App` naming the app that serves the host (`staff`, `field`, `portal` or `site`), from the address's kind in `tenant_domains`; or 404, which goes straight back to the browser. An address not yet connected gets 404 too.
- **An agency's own address (TEN-02).** The Owner adds it on Settings: Domains (or an operator on the console's Tenant page), and the page lists two records to add where the address was bought:
  - a CNAME from the address to `EDGE_HOST` (`edge.dev.tendline.app`, `edge.staging.tendline.app`); for a bare domain (`agency.org`), an A record to the edge's address instead;
  - a TXT record at `_tendline.<address>` with `tendline-verify=<token>`, a token made for that one row. Pointing at Tendline alone proves nothing: anyone can point a name anywhere. The token shows the agency holds the name.
  The page checks DNS every 30 seconds while it is open and on "Check now". When both records are there, `verified_at` is set and only then does the address resolve, route and get a certificate. Two agencies may both add the same name, but only one can connect it (a unique index on `host` where `verified_at` is set); the other is told, in words that name no one, that the address can't be connected here. Names under Tendline's own (`*.tendline.app`) and `.localhost` can't be added by an Owner; the ones made with an agency come connected. "Send to IT" emails the same records, at most 5 an hour per address. Multi-part public suffixes (`agency.co.uk`) are taken as a sub-name of `co.uk`: such an address gets a CNAME, which works for any name but the bare domain.
- Caddy removes any `X-Tendline-App` the browser sends, asks `/route`, and sends the request to that app's Service. So an agency's own domains need no naming rule: `portal.agency.com` and `clients.agency.com` both work. The console and Tendline's own website (the bare `dev.`, `staging.` and, in production, `tendline.app`) have no agency; their hosts are written in `routes.caddy`. Agencies can't take those names as short names (`RESERVED_TENANT_SLUGS`). The browser never reaches the API.
- Nonprod hosts are `app.<agency>.dev.tendline.app`, `field.`, `portal.`, `<agency>.dev.tendline.app` (website), `console.dev.tendline.app`, `dev.tendline.app` itself (Tendline's own website, never indexed outside prod; `www.dev.tendline.app` forwards to it), and the same under `staging.tendline.app`. Caddy picks the namespace from the suffix. The tenant import adds these addresses with `--domain-suffix=dev.tendline.app`.
- A request marked with a release (the `X-Deployment-Id` header or `?dpl=`, which Next.js adds) goes to that release's Service, `<app>-v<commit>`, if it still exists, so a page left open across a release keeps working on its own version (REL-16, [Release](../05-delivery/release.md#pages-left-open-across-a-release)). Each namespace keeps the previous release beside the live one: one `<app>-previous` pod per web app and `api-previous`.
- **Two Caddy copies** share their certificates and locks through Postgres (the `caddy` database, D-33), so either copy can get an agency's certificate and the other sees it.
- Coraza blocks requests that match the OWASP Core Rule Set, in every environment, so a false positive shows up in staging before it reaches production. Caddy is built with the Coraza module into Tendline's own image. Settings:
  - PUT, PATCH and DELETE are allowed (the rule set allows only GET, HEAD, POST and OPTIONS by default).
  - A Next.js server action called with plain values posts its arguments as JSON with `Content-Type: text/plain`, which the rule set refuses (rule 920420). Rule 900230 allows `text/plain` only on a request with a `Next-Action` header, and reads that body as JSON, so every argument is still checked. `deploy/images/caddy/waf-test.sh` runs the snippet in the image on every pull request: server actions, forms and API JSON pass; text/plain without the header, SQL injection and script get 403.
  - A body may be up to 25 MiB (documents are up to 20 MB); a body that is not a file upload, such as an offline sync batch, up to 5 MiB. Larger bodies are refused with 413, never checked in part.
  - The audit log is off, and Coraza's own log lines are dropped: they quote the text that matched a rule, which can be part of a note. A blocked request shows in the access log as a 403.
- The load balancer keeps the visitor's address (`externalTrafficPolicy: Local`), so the firewall and the logs see the real client.
- Caddy access logs carry host, path, status and timing only. URLs never carry client data by design (see [HIPAA compliance](../04-security/hipaa-compliance.md)).

## Database

- PostgreSQL 18, private network access only (a delegated subnet in the cluster's network). Migrations run as a Job inside the cluster.
- Extensions allowed: `CITEXT`, `PGCRYPTO`.
- Nonprod: one server, databases `tendline_dev` and `tendline_staging`, 7-day backups.
- Dedicated databases (TEN-09): an agency moved to its own database gets one on the same server (or its own server), with the same schema. Its addresses go in the vault and the environment's Secrets as `TENANT_DATABASE_URL_<REF>` (API and worker) and `TENANT_DATABASE_OWNER_URL_<REF>` (migration Job). The migration Job makes the environment's login and runs every migration on each of them, so code and schema always match. None exists yet.
- Production: its own server, 35-day point-in-time restore, geo-redundant backups (see [Operations](../05-delivery/operations.md)).
- Roles: `tendline_owner` (server admin; migrations only; it has `BYPASSRLS`, so its tools name the agency in every query, and the local owner has it too), and one app role per environment (`tendline_app_dev`, `tendline_app_staging`, `tendline_app_prod`) that the migration Job creates (`packages/db/src/roles.ts`) with `NOSUPERUSER NOBYPASSRLS` and `CONNECT` on its own database only. The Job sends Postgres a SCRAM verifier (the stored form of a password), never the password itself. The migration Job also removes `CONNECT` from `PUBLIC` on that database, so no other login on the server can open it. On Azure the server admin has `BYPASSRLS`: row-level security does not limit it. So code that runs as `tendline_owner` names the agency in each query, or does agency work through the app role (the dev seed does).
- Caddy's certificate store: the `caddy` database and the `caddy` login, one per server (D-33). No client data. The `caddy-db-role` Job (`deploy/k8s/platform/jobs`) makes the login. Caddy's connection address holds no password, because the storage plugin logs it; Caddy reads the password from `PGPASSWORD`.
- Passwords: Postgres keeps only SCRAM-SHA-256 hashes of login passwords. The plain passwords exist only in the vault, in the encrypted OpenTofu state, and in the Kubernetes Secrets the services read them from. A user's sign-in password is never stored; Better Auth keeps a salted scrypt hash.

## Images

The release builds one image per app per commit on `main` and pushes it to Azure Container Registry (`crtendlinenonprodcus.azurecr.io`, D-35). The cluster pulls with its own identity, so no registry password exists. Staging and production run the image `main` built, by digest (REL-02).

## Email

The API and the worker send through Azure Communication Services (`EMAIL_DRIVER=acs`, D-34), from `donotreply@<env>.tendline.app`. Each sending domain is verified in Azure through DNS records at Cloudflare (`tofu output email_dns_records`). A message never carries client details. Microsoft retires ACS Email on Sep 30, 2028; the replacement is Q-30. Locally, mail goes to Mailpit over SMTP.

## The dev HUD

Dev pages can show the WizeLens HUD: each request a page makes, with its trace through the app, the API and the database (D-37).

- A WizeLens hub runs in `tendline-dev` (`deploy/k8s/overlays/dev/hud`, image `tendline-wizelens-hub`). It keeps traces in memory for 24 hours and calls nothing.
- Each dev service sends its scrubbed spans to the hub as well as to the collector (`packages/telemetry`, `hudExport`). The hub gets nothing the collector does not.
- Caddy sends `/_wizelens` on any dev address to the hub, and answers 404 for it everywhere else.
- The hub asks for its token (`DEV-HUD-TOKEN` in the vault) on every call. To see the HUD, open `https://<a dev address>/_wizelens/` once and give the token; the hub keeps it in a cookie for that address. A visitor without it gets no HUD.
- Staging and production run no hub, set no `TENDLINE_HUD`, and the code checks `TENDLINE_ENV=dev` as well.

## Files

The browser never gets a link to a file: the API reads it and sends it on after the tenant and role checks. So the storage account accepts traffic only from the cluster's subnet and has no CORS rules. Each environment has its own container; objects live under `tenants/<tenant_id>/`. Versioning and soft delete are on (7 days nonprod, 35 days prod).

In Azure the API uses the Azure Blob adapter (`STORAGE_DRIVER=azure`) with the account key from the vault; locally it uses the S3 adapter against MinIO. Both sign their own requests, so no vendor SDK is in the image.

## OpenTofu layout

| Root | Applied by | Holds |
| --- | --- | --- |
| `deploy/opentofu/bootstrap` | A person with Owner on the subscription, once per environment set | The resource groups, state storage, the GitHub OIDC identity, every role grant (on Tendline's groups only) and the budget |
| `deploy/opentofu/azure` | The release pipeline | Network, cluster, reserved IP, database server, vault, file storage, generated secrets |

State is encrypted by OpenTofu before it is stored, because it holds the database passwords and the storage key. Setup steps are in [deploy/opentofu/README.md](../../deploy/opentofu/README.md).

The workloads (Deployments, Services, Caddy, NetworkPolicies) are Kustomize in `deploy/k8s`, applied by the deploy pipeline.

## DNS

`tendline.app` is registered at Cloudflare, and its DNS is there. Nonprod needs four **DNS-only** (grey cloud, not proxied) A records pointing at the reserved IP `20.40.223.161`: the wildcards `*.dev.tendline.app` and `*.staging.tendline.app`, and the bare `dev.tendline.app` and `staging.tendline.app` for Tendline's own website, which a wildcard does not cover. A wildcard covers names of any depth below it, so `app.tk.dev.tendline.app` needs no record of its own. Nothing of Tendline's is in `wize-infrastructure`.

## Moving to another owner, subscription or cloud

1. Apply `deploy/opentofu/bootstrap` in the new subscription, then the release creates the environment.
2. Restore the nightly portable backup (`pg_dump` plus object storage copy).
3. Deploy the same images.
4. Point the domains at the new reserved IP.

For another cloud, write `deploy/opentofu/<cloud>` first; the images and manifests do not change. The [architecture](architecture.md#key-non-functional-targets) target is under 2 weeks with no code changes.
