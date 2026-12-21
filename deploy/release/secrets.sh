#!/usr/bin/env bash
# Writes the cluster's Secrets from the vault (REL-10). Run by release.yml,
# signed in to Azure and to the cluster. Values go from the vault to the
# cluster through files only this user can read; none is printed.
#
#   deploy/release/secrets.sh <env> [<vault>]      env: dev or staging
set -euo pipefail
env="${1:?env}"
vault="${2:-kv-tendline-nonprod-cus}"
ENV="${env^^}"
ns="tendline-$env"

dir="$(mktemp -d)"
trap 'rm -rf "$dir"' EXIT
chmod 700 "$dir"

# fetch <file> <vault secret name>
fetch() {
  local value
  value="$(az keyvault secret show --vault-name "$vault" -n "$2" --query value -o tsv)"
  if [ -z "$value" ]; then echo "The vault has no value for $2" >&2; exit 1; fi
  if [ "${GITHUB_ACTIONS:-}" = "true" ]; then echo "::add-mask::$value"; fi
  printf '%s' "$value" > "$dir/$1"
}

# fetch_optional <file> <vault secret name>: 0 if the vault holds a value, 1 if not.
fetch_optional() {
  local value
  value="$(az keyvault secret show --vault-name "$vault" -n "$2" --query value -o tsv 2>/dev/null || true)"
  [ -n "$value" ] || return 1
  if [ "${GITHUB_ACTIONS:-}" = "true" ]; then while IFS= read -r line; do [ -n "$line" ] && echo "::add-mask::$line"; done <<< "$value"; fi
  printf '%s' "$value" > "$dir/$1"
}

# secret <namespace> <name> <KEY=file>...
# A Secret whose value changed is added to CHANGED_SECRETS (for release.yml):
# an app reads its Secret only at start, so the release restarts it.
changed=()
secret() {
  local namespace="$1" name="$2"
  shift 2
  local args=()
  for pair in "$@"; do args+=("--from-file=${pair%%=*}=$dir/${pair#*=}"); done
  local before after
  before="$(kubectl get secret "$name" -n "$namespace" -o jsonpath='{.metadata.resourceVersion}' 2>/dev/null || true)"
  kubectl create secret generic "$name" -n "$namespace" "${args[@]}" --dry-run=client -o yaml \
    | kubectl apply --server-side --field-manager=tendline-release --force-conflicts -f - >/dev/null
  after="$(kubectl get secret "$name" -n "$namespace" -o jsonpath='{.metadata.resourceVersion}')"
  if [ "$before" = "$after" ]; then echo "secret $namespace/$name written (no change)"; return; fi
  changed+=("$namespace/$name")
  echo "secret $namespace/$name written (changed)"
}

fetch db_url "$ENV-DATABASE-URL"
fetch db_admin_url "$ENV-DATABASE-ADMIN-URL"
fetch app_db_password "$ENV-APP-DB-PASSWORD"
fetch auth_secret "$ENV-BETTER-AUTH-SECRET"
fetch acs "ACS-CONNECTION-STRING"
fetch storage_key "AZURE-STORAGE-KEY"
fetch caddy_url "CADDY-DATABASE-URL"
fetch caddy_admin_url "CADDY-DATABASE-ADMIN-URL"
fetch caddy_password "CADDY-DB-PASSWORD"
fetch wizelens "wizelens-otlp"

api=(DATABASE_URL=db_url BETTER_AUTH_SECRET=auth_secret ACS_CONNECTION_STRING=acs AZURE_STORAGE_KEY=storage_key)
worker=(DATABASE_URL=db_url ACS_CONNECTION_STRING=acs AZURE_STORAGE_KEY=storage_key)
# Dev only: mail to a made-up person goes to a real inbox. DEV-MAIL-MAP holds
# "made-up = real" pairs, one per tester (EMAIL_TEST_MAP); DEV-MAIL-TO is one
# inbox for the rest (EMAIL_TEST_INBOX). Both can be left out.
if [ "$env" = "dev" ]; then
  if fetch_optional dev_mail_map "DEV-MAIL-MAP"; then api+=(EMAIL_TEST_MAP=dev_mail_map); worker+=(EMAIL_TEST_MAP=dev_mail_map); fi
  if fetch_optional dev_mail_to "DEV-MAIL-TO"; then api+=(EMAIL_TEST_INBOX=dev_mail_to); worker+=(EMAIL_TEST_INBOX=dev_mail_to); fi
fi
secret "$ns" api-secrets "${api[@]}"
secret "$ns" worker-secrets "${worker[@]}"
secret "$ns" migrate-secrets DATABASE_OWNER_URL=db_admin_url APP_DB_PASSWORD=app_db_password
# Dev only: the shared password of the synthetic people (the dev-logins task in release.yml).
if [ "$env" = "dev" ]; then
  fetch dev_staff_password "DEV-STAFF-PASSWORD"
  secret "$ns" seed-secrets DEV_STAFF_PASSWORD=dev_staff_password
  # D-37: the dev HUD's hub token.
  fetch dev_hud_token "DEV-HUD-TOKEN"
  secret "$ns" hud-secrets TENDLINE_HUD_TOKEN=dev_hud_token
fi
secret tendline-platform caddy-db url=caddy_url password=caddy_password
secret tendline-platform caddy-db-admin url=caddy_admin_url password=caddy_password
secret tendline-platform wizelens-otlp INGEST_KEY=wizelens
if [ -n "${GITHUB_ENV:-}" ]; then echo "CHANGED_SECRETS=${changed[*]}" >> "$GITHUB_ENV"; fi
