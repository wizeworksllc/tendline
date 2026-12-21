# Release

Status: **Draft**. How a change gets from a pull request to production, and what must exist before the first release. Built on D-28 ([Hosting](../03-architecture/hosting.md)).

## Environments

| Environment | Where | Data | Deployed when | Who approves |
| --- | --- | --- | --- | --- |
| Dev | `tendline-dev` on `aks-tendline-nonprod-cus` | Synthetic | Every merge to `main` | No one; the checks |
| Staging | `tendline-staging` on `aks-tendline-nonprod-cus` | Synthetic, realistic volumes | A release tag (`v0.x.y`) | WizeWorks, by tagging |
| Production | `tendline-prod` on the production cluster | Real client data | After staging passes, in the release window | A named person in the GitHub `prod` environment |

The version goes to `v1.0.0` at go-live (March 1, 2027).

## The pipelines

| Workflow | Runs on | Does |
| --- | --- | --- |
| `ci.yml` | Every pull request | The build gates (REL-03). A failure blocks the merge |
| `release.yml` | Merge to `main` (dev), a `v*` tag (staging), or run by hand with a commit (rollback, REL-08) | Image build (on `main` only), OpenTofu plan and apply, Secrets from the vault, the platform, the migration Job, the apps by digest, then the checks. The steps are in `deploy/release/` so they also run by hand |

Both run on GitHub Actions and sign in to Azure by OIDC. No cloud key is stored in GitHub.

### Pages left open across a release

People keep the apps open all day, so a release often lands while a page is open, sometimes with a note half typed. The page must keep working until the person chooses to reload (REL-16).

Each Next.js app is built with the commit as its deployment id (`NEXT_DEPLOYMENT_ID`, passed by `release.yml` to every image build). Next.js marks every request an open page makes with it: the `X-Deployment-Id` header on page moves and server actions, `?dpl=` on script and style files. The release keeps the version that was running in a previous slot (`deploy/release/versions.sh`, just before the rollout):

- What runs now is copied to `<app>-previous` for the API and the six web apps, one pod each. The previous web apps call `api-previous`, so an old page talks only to old code. The previous release runs against the new schema, which REL-07 already requires.
- The previous pods have the lowest priority (`tendline-previous`) and ask for 5m of CPU: they serve only pages left open, and on a full node they give way to the new release. A previous web app is ready only while `api-previous` answers its health check, so if the old API is pushed off the node, its pages go to the live app within about 30 seconds instead of waiting on it.
- All or nothing: if `api-previous` has not started 3 minutes into the release, the whole slot is removed, and pages left open go to the live app as they did before REL-16. A previous web app that does not start gets no Service. The first try on dev (December 15) found the node's CPU fully reserved: `api-previous` stayed pending while its web apps ran, and old pages waited on an API that was not there. That is why.
- Each app gets a Service per version, `<app>-v<first 12 of the commit>`, for the new release and the previous one. It selects pods by `tendline.app/app` and `tendline.app/version` (the release stamps every pod with its version), so it finds the old pods in the live Deployment while it rolls, then the previous slot's.
- Caddy sends a request marked with a version to that version's Service (the `to_app` snippet in the platform Caddyfile). A request with no mark, a new tab, goes to the live app.
- The previous slot stays until the next release replaces it. A page two releases old has no Service any more: Caddy sends its request, body and all, to the live app. `deploy/images/caddy/version-test.sh` checks all of this in CI.

A page two releases old can still ask for code the live build no longer has. Next.js reloads it on its next page move. A button pressed on it fails, and every app's page error and layout error then say "The app was updated. Reload to go on." with one Reload button (`@tendline/ui/app-updated`). In the consultant app, work waiting to send is kept on the device (IndexedDB), so the reload loses none of it, and the page says so.

Next.js 16 answers a server action from the old page with 409 (and the `x-nextjs-action-not-found` header; without it, the body "Server Action unavailable."). A form that catches its own action errors must not turn that into "Try again": pressing again fails the same way until a reload (page review P07). So every action caller goes through the shared guard in `@tendline/ui/app-updated`: `guardAction` wraps every `useActionState` action, and a caller with its own catch calls `guardAppUpdated(error, { name: words })` first. On a release error it keeps the typed words in this tab (`sessionStorage`, restored once with `takeDraft` after the reload) and opens `AppUpdatedDialog`, which every app's layout holds: "The app was updated. Reload to go on." with one Reload button. A test fails if a `useActionState` call skips `guardAction`.

An open page also learns when a newer version is live, before anything fails. Each app answers `/release.json` with its commit. Every 5 minutes, and when the tab comes back into view, the page compares that with its own and, if they differ, shows a toast that stays: "A new version is ready. Finish what you are typing, then reload." with one Reload button (`UpdateReady` in `@tendline/ui/app-updated`, REL-16). The consultant app adds that work waiting to send stays on the device. The person picks the moment, so nothing typed is lost to a reload they did not choose.

### Release notes

Every pull request that changes what runs carries a note in `packages/releases/notes/next/`: what changed, who it is for, and the words in English and Spanish (REL-17, D-115). `ci.yml` stops one without it. How to write a note is in the [package's README](../../packages/releases/README.md).

To release:

1. `pnpm release:cut minor` moves the waiting notes into `notes/<version>/` with the day's date. Merge that pull request.
2. Wait for dev, then tag that commit `v<version>`. `release.yml` refuses a tag with no notes of its own, or with notes still waiting.
3. Before production, open Releases in the console and send the notes to the agency's project lead (REL-06).

People see a change once the version with it runs where they work. Notes still in `next/` show nowhere, so on dev a new page can be live before its note is.

The morning after a production release, the Owners and Operations of each agency get its changes by email. Nobody has to send it (REL-19). A release rolled back before 7 AM is not announced.

Release 0.1.0 holds the changes from before this existed. It was never tagged or deployed as a release of its own.

## Requirements

| ID | Requirement | Done when |
| --- | --- | --- |
| REL-01 | **Infrastructure goes first.** A release applies `deploy/opentofu/azure` for its environment before it deploys any app. A plan that would destroy or replace a resource stops, and a person reads it and approves it | A test plan that removes a resource stops the pipeline with the plan shown |
| REL-02 | **Build once.** Each of the eight apps builds one image per commit on `main`, tagged with the commit SHA and pushed to a private registry. Staging and production deploy that image by its digest; nothing is rebuilt for them | The digest running in production matches the one tested in staging |
| REL-03 | **Build gates on every pull request:** lint, typecheck, unit tests, database and row-level security tests, the tenant isolation suite, the PHI-in-logs test, the cloud-SDK ban, workspace boundaries and `check:slop`. All run on Docker Compose with no cloud | A pull request with any failing gate cannot merge |
| REL-04 | **Staging gates on every release tag:** the ten user flows end to end, the white-label check with a second tenant, and a smoke test of every tenant domain | A tag whose staging checks fail cannot be promoted |
| REL-05 | **Production needs a person.** The `prod` environment in GitHub has required reviewers. Only an image that passed REL-04 on staging can be offered | A promotion of an untested digest is refused |
| REL-06 | **Release window.** Production releases go out outside business hours (Pacific): weekly during hypercare, then every two weeks. T&K's project lead gets the release notes before each one, sent from Releases in the console, which keeps when they went and who sent them (REL-17) | Release notes sent; deploy time in the window |
| REL-07 | **Migrations are safe to roll back over.** Every migration is backward-compatible with the previous release (add first, remove in a later release). They run as a Job with the owner role before the rollout starts; the rollout waits for the Job and stops if it fails. Production never runs a down migration; a fix rolls forward | The previous image runs correctly against the new schema in staging |
| REL-08 | **Rollback in 15 minutes.** Redeploying the previous digest is one pipeline run, with no rebuild and no migration | Rehearsed on staging before the pilot |
| REL-09 | **Health decides the rollout.** Every app has readiness and liveness probes. A rollout that is not ready in 10 minutes stops and keeps the old pods. After a rollout the pipeline checks: each tenant domain answers, an unknown domain gets 404, and the certificate `ask` check answers yes only for a known domain | A broken image never takes over from a working one |
| REL-10 | **Secrets only from the vault.** The deploy reads secrets from the environment's Key Vault and writes them into the namespace. No secret in the repository, an image, a workflow file or a log | The secret scan in `ci.yml` passes; images hold no `.env` |
| REL-11 | **No client data in release material.** Release notes, pipeline logs, test fixtures and seed data are synthetic and carry no PHI. A release note names no agency and no person, and does not describe a security problem | Covered by REL-03 and the PR checklist in [Do not do](../07-standards/do-not-do.md) |
| REL-12 | **Every production release is recorded:** version, image digests, migrations run, who approved, start and end time. Kept as the GitHub deployment record and in the monthly report to T&K | The record exists for every production deploy (HIPAA change control) |
| REL-13 | **Emergency fixes** branch from the production tag, pass the same gates, may ship outside the window, and T&K's project lead is told the same day | Same as REL-03 to REL-05 |
| REL-14 | **A new agency is not a release.** Adding a tenant or a tenant domain is done in the console; Caddy gets the certificate on first visit after the `ask` check | A new tenant domain serves over HTTPS with no deploy |
| REL-15 | **Patching is automatic.** AKS applies patch versions and node images itself, in a maintenance window outside business hours. A minor Kubernetes upgrade is an OpenTofu change that goes through REL-01 | Checked monthly ([Operations](operations.md)) |
| REL-16 | **A release never breaks an open page.** A page drawn before a release keeps working on its own version, server actions included, until the next release: the previous release runs beside the new one and Caddy sends each page's requests to the version that drew it | `version-test.sh` passes in CI; on dev, a note typed before a release saves after it |
| REL-17 | **Every change has its words.** A pull request that changes an app or a package carries a release note; a change people cannot notice carries an internal one. A release is numbered in the code before it is tagged. The console lists every version, its changes, which one runs here and when its notes were sent | A pull request with no note fails; a tag that does not match its notes stops; the console shows the running version |
| REL-18 | **People see what changed.** The staff and consultant apps have What's new, in the person's language: the changes to pages they use, each opening its page. The office also sees every change, the family portal's included. The menu on their name shows how many are unread, and one toast a release says it. Someone added after a release has nothing unread from before | A consultant sees only the consultant app's changes; opening the page clears the count on every device |
| REL-19 | **The office is told by email.** The morning after a release reaches production, each Owner and Operations person gets one email with its changes, the changes for consultants and families last. Sent by the worker between 7 AM and 5 PM on the agency's clock, only where `TENDLINE_ENV` is `prod`. Not sent to someone who already read the release in the app, and not for a release cut more than 30 days before | One email a person a release; dev and staging send none |

Requirement IDs go in commit messages, test names and PR titles, as for every other requirement.

## Accounts in each environment (D-36)

| Environment | Data | Who signs in |
| --- | --- | --- |
| Dev | Synthetic, from the seed task on every dev release (`deploy/release/task.sh`, after the apps). Most parts are made only once; a few steps run every time and put right what an earlier run left wrong (credentials, `fillCredentials`; visits, `repairVisits`: no visit outside 7:30 AM to 7 PM, past booked visits missed, check-in points near their place, the visit's place as its note gives it), so a seed fix reaches dev without a wipe | Every synthetic person and the synthetic operators, with the password in the vault: `az keyvault secret show --vault-name kv-tendline-nonprod-cus -n DEV-STAFF-PASSWORD --query value -o tsv`. Also the real operator. Mail to a made-up person (a domain kept for tests: `.test`, `example.org` and the like) goes to a real inbox (dev only). First the tester's own: the vault secret `DEV-MAIL-MAP` holds one `made-up = real` pair a line, such as `monique.ferris@tk.example.org = monique@agency.com` (`EMAIL_TEST_MAP`). Then the rest go to `DEV-MAIL-TO`, one address that can hold `{user}`, the made-up address's part before the @ (`EMAIL_TEST_INBOX`). Both are optional; with neither, that mail is not sent. A changed secret reaches dev at the next release. So sign-in codes, password resets and invitations for the synthetic people arrive in a real inbox. Each agency also has tester sign-ins (PLAT-10, `dev-seed/testers.ts`): two people for each staff role, two parents and two house managers, for the agency's own testers. Two-step sign-in ties an account to one phone, so a tester never shares the team's. The tester consultants get visits booked every weekday two weeks ahead, at clients a tester BCBA supervises |
| Staging, production | None until people enter it | The real operator, added once; then each agency's Owner, invited from the console |

Add an operator (any environment, signed in to its cluster):

```bash
deploy/release/add-operator.sh dev "<name>" <email> platform_admin
```

It emails a "Set your password" link to that environment's console. The console asks for a second factor on first sign-in. A suspension or support access needs a second platform admin to approve it, so a real team needs two.

To see the WizeLens HUD on a dev page, open `/_wizelens/` on that address once and give the token: `az keyvault secret show --vault-name kv-tendline-nonprod-cus -n DEV-HUD-TOKEN --query value -o tsv`.

## Before the first release (nonprod)

- [x] Where nonprod lives: the existing WizeWorks subscription, own resource groups (D-29).
- [x] OpenTofu for the bootstrap and the environment, written and validated (`deploy/opentofu`).
- [x] The repository is on GitHub: `wizeworksllc/tendline`, private (Dec 11, 2026).
- [ ] `main` protected: pull requests only, and the `ci` checks must pass. GitHub refuses this for a private repository on the free plan; it needs GitHub Pro or a paid organization plan.
- [x] The GitHub identity: the bootstrap applied again with the subject prefix `repo:wizeworksllc@350084568/tendline@1492304692` (GitHub's fixed-ID form). It trusts `main` and the `dev` and `staging` environments, never a pull request.
- [x] In GitHub: the variables `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, the secret `TOFU_STATE_PASSPHRASE`, and the environments `dev` and `staging` (staging limited to `v*` tags and `main`) (`deploy/opentofu/README.md`).
- [x] The image registry `crtendlinenonprodcus.azurecr.io` (D-35). The cluster pulls with its own identity; no registry password exists.
- [x] `deploy/opentofu/bootstrap` applied for nonprod (Dec 10, 2026). Applied again with the GitHub subject prefix once the repository exists.
- [x] `deploy/opentofu/azure` for nonprod: network, cluster, reserved IP, Postgres, vault, storage, secrets (Dec 10, 2026), and the `caddy` database and its secrets (D-33).
- [x] DNS-only wildcard A records `*.dev.tendline.app` and `*.staging.tendline.app` in Cloudflare, pointing at `20.40.223.161` (Dec 10, 2026).
- [x] DNS-only A records `dev.tendline.app` and `staging.tendline.app` in Cloudflare, pointing at `20.40.223.161`, for Tendline's own website (MKT-01). The wildcards don't cover the bare names (Dec 11, 2026).
- [x] A `Dockerfile` for each of the eight apps (`apps/<app>/Dockerfile`, built from the repository root), each built and started locally: the API answers health, the certificate check and the app lookup; the migration step runs from the API image; the worker makes its pass; each web app serves its sign-in page or the agency's site; `www` serves Tendline's own site. All run as a non-root user on a read-only filesystem.
- [x] `deploy/k8s/platform` (Caddy, collector, Valhalla, network rules) and the `dev` and `staging` namespaces, checked against the cluster.
- [x] Tendline's Caddy image, built with the Coraza module, the OWASP Core Rule Set (D-30) and Postgres certificate storage (D-33), and tested: GET, PUT, PATCH and DELETE pass; script and SQL injection get 403; a 21 MB upload and a 4 MiB sync body pass; a 27 MB upload and a 6 MiB body get 413; no matched text reaches the logs; Caddy makes its tables in Postgres.
- [x] Caddy routing tested with stand-in apps: each host reaches its app, a forged `X-Tendline-App` is replaced, and an unknown host gets no certificate.
- [x] `deploy/k8s/base/<app>` for each app, and the `dev` and `staging` overlays that list them with their settings, checked against the cluster.
- [x] The API's bind address is a setting: `API_HOST` (default `127.0.0.1`); the cluster sets `0.0.0.0`.
- [x] The API's Service has two ports: `80` to `http`, and `4001` to `internal`.
- [x] The Secrets `api-secrets` and `worker-secrets` in each app namespace, from the vault: written by `deploy/release/secrets.sh` on every release.
- [x] A migration Job (`deploy/k8s/jobs/migrate`, run with `deploy/k8s/overlays/<env>/migrate`): it makes the environment's `tendline_app_<env>` login, runs the migrations, then imports `tenants/` with the environment's host names. Run twice against a local database from the API image, read-only and non-root; the second run changed nothing. The cluster accepts it for dev and staging.
- [x] The Secret `migrate-secrets` in each app namespace, from the vault (`DATABASE_OWNER_URL`, `APP_DB_PASSWORD`): `deploy/release/secrets.sh`.
- [x] An email sender for nonprod: Azure Communication Services (D-34), `EMAIL_DRIVER=acs`. Production refuses to start without an email driver. A test message was accepted.
- [x] `dev.tendline.app` and `staging.tendline.app` verified for sending (Domain, SPF, DKIM, DKIM2) and linked (Dec 10, 2026). A test message from each address was accepted.
- [ ] Production's sending domain, verified the same way.
- [x] An Azure Blob storage adapter (`STORAGE_DRIVER=azure`), tested against Azurite: a 21 MB file round trip, a missing file, and a wrong key refused. The real account is checked from inside the cluster at the first deploy (it refuses traffic from anywhere else).
- [x] The API's certificate check and app lookup on the internal port: `GET /tls-ask` and `GET /route` (TEN-02, `apps/api/src/edge.ts`).
- [x] A WizeLens project for Tendline and an ingest key, in the vault as `wizelens-otlp` (Dec 10, 2026).
- [x] The deploy writes it as the Secret `wizelens-otlp` (key `INGEST_KEY`) in `tendline-platform` (`deploy/release/secrets.sh`). The address, `https://app.wizelens.com`, is already in `platform-settings`.
- [x] The Secrets `caddy-db` and `caddy-db-admin` in `tendline-platform`, then the `caddy-db-role` Job: on every release (`deploy/release/secrets.sh`, `run-job.sh`).
- [x] The migration Job removes `CONNECT` from `PUBLIC` on its environment's database. Tested: another login is refused (`packages/db/test/roles.test.ts`). Confirm on Azure at the first deploy, where the admin is not a superuser.
- [ ] On staging, before real data: send a note that trips a firewall rule, and check that none of its text is in Caddy's logs or in WizeLens.
- [x] `ci.yml` and `release.yml` (`.github/workflows`), checked with actionlint and shellcheck. Each release's manifests, pinned by digest, were accepted by the cluster in a test run. A commit with no image in the registry is refused.
- [x] The first release: merge to `main`, then watch dev come up (Dec 11, 2026, run 48746301728). Then the dev seed and sign-ins (D-36), and the HUD (D-37).

## Before the pilot (production, early February)

- [ ] Q-20: the account that holds production.
- [ ] BAAs signed: T&K and WizeWorks; the cloud's BAA covers the cluster, database, storage and vault.
- [ ] The production subscription, `prod.tfvars` and `prod.backend.hcl`, the bootstrap applied there, and the `prod` overlay, with `TENDLINE_ENV=prod` (without it no release email goes out, REL-19).
- [ ] REL-08 rollback rehearsed on staging.
- [ ] A restore of the nightly portable backup, tested and logged.
- [ ] The risk assessment names the production cluster and everything that runs on it.
