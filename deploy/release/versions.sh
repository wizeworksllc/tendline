#!/usr/bin/env bash
# REL-16: a page left open across a release keeps working on the version that
# drew it, so nothing typed into it is lost. Run by the release just before the
# apps roll out.
#
#   deploy/release/versions.sh <env> <commit>
#
# 1. The previous slot. What runs now is copied to <app>-previous, for the API
#    and the six web apps, one copy each. The copies keep their image, settings
#    and labels; their web apps call api-previous, so an old page talks only to
#    old code. The previous release must run against the new schema (REL-07).
#    The copy stays until the next release replaces it.
#    - Its pods have the lowest priority (tendline-previous), so they never keep
#      the new release from starting on a full node, and ask for almost no CPU:
#      they serve only pages left open.
#    - A previous web app is ready only while api-previous answers, so if the
#      old API is gone its pages go to the live app rather than wait on it.
#    - All or nothing: if api-previous does not start, the whole slot is
#      removed and pages left open go to the live app, as before REL-16.
# 2. The version Services. <app>-v<first 12 of the commit>, one for the new
#    release and one for the previous one. Caddy sends a request marked with a
#    version to its Service (the to_app snippet in the platform Caddyfile).
#    Services for any older version are removed: their pages go to the live app.
#
# The first release with this script finds no tendline.app/version label on the
# running apps, so it keeps no previous slot; the release after it does.
set -euo pipefail
env="$1" commit="$2"
ns="tendline-$env"
new="${commit:0:12}"
fronts="staff field portal site console www"
# The old API, as the previous web apps reach it (each overlay's <app>-settings
# has http://api/api/v1 for the live one).
previous_api="http://api-previous/api/v1"

# version_of <deployment>: its pods' version label, or nothing.
version_of() {
  kubectl -n "$ns" get deployment "$1" -o jsonpath='{.spec.template.metadata.labels.tendline\.app/version}' 2>/dev/null || true
}

# keep_previous <deployment> [api url]: copies the running deployment to
# <deployment>-previous. With an api url, the copy is a web app: it calls that
# API and is ready only while that API answers.
keep_previous() {
  kubectl -n "$ns" get deployment "$1" -o json | jq --arg n "$1-previous" --arg api "${2:-}" '
    {
      apiVersion, kind,
      metadata: { name: $n, labels: (.metadata.labels + { "app.kubernetes.io/name": $n }) },
      spec: (.spec
        | .replicas = 1
        | .template.spec.priorityClassName = "tendline-previous"
        | .template.spec.containers[0].resources.requests.cpu = "5m"
        | .selector.matchLabels["app.kubernetes.io/name"] = $n
        | .template.metadata.labels["app.kubernetes.io/name"] = $n
        | if $api == "" then . else
            .template.spec.containers[0].env = ([(.template.spec.containers[0].env // [])[] | select(.name != "TENDLINE_API_URL")] + [{ name: "TENDLINE_API_URL", value: $api }])
            | .template.spec.containers[0].readinessProbe = {
                exec: { command: ["node", "-e", "fetch(process.env.TENDLINE_API_URL + \"/health\", { signal: AbortSignal.timeout(3000) }).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"] },
                periodSeconds: 10,
                failureThreshold: 2,
                timeoutSeconds: 5
              }
          end)
    }' | kubectl -n "$ns" apply -f -
}

# drop_previous: removes the whole previous slot.
drop_previous() {
  for app in api $fronts; do kubectl -n "$ns" delete deployment "$app-previous" --ignore-not-found; done
  kubectl -n "$ns" delete service api-previous --ignore-not-found
}

# version_service <app> <version>
version_service() {
  kubectl -n "$ns" apply -f - <<EOF
apiVersion: v1
kind: Service
metadata:
  name: $1-v$2
  namespace: $ns
  labels:
    tendline.app/version-of: $1
    tendline.app/version: "$2"
spec:
  selector:
    tendline.app/app: $1
    tendline.app/version: "$2"
  ports:
    - name: http
      port: 80
      targetPort: http
EOF
}

# 1. The previous slot: the API first, as the previous web apps call it.
running="$(version_of api)"
if [ -n "$running" ] && [ "$running" != "$new" ]; then
  keep_previous api
  kubectl -n "$ns" get service api -o json | jq '
    {
      apiVersion, kind,
      metadata: { name: "api-previous", labels: { "app.kubernetes.io/name": "api-previous" } },
      spec: { selector: { "app.kubernetes.io/name": "api-previous" }, ports: .spec.ports }
    }' | kubectl -n "$ns" apply -f -
  for app in $fronts; do
    if [ "$(version_of "$app")" = "$running" ]; then keep_previous "$app" "$previous_api"; fi
  done
elif [ -z "$running" ]; then
  echo "No version label on the running API yet, so no previous slot this release"
else
  echo "Already on $new: the previous slot stays as it is"
fi

if kubectl -n "$ns" get deployment api-previous >/dev/null 2>&1 &&
  ! kubectl -n "$ns" rollout status deployment/api-previous --timeout=3m; then
  echo "api-previous did not start: no previous slot this release; pages left open go to the live app" >&2
  drop_previous
fi

# 2. The version Services. A previous web app that did not start gets none, so
# its pages go to the live app.
for app in $fronts; do
  version_service "$app" "$new"
  keep="$new"
  previous="$(version_of "$app-previous")"
  if [ -n "$previous" ] && [ "$previous" != "$new" ]; then
    if kubectl -n "$ns" rollout status "deployment/$app-previous" --timeout=2m; then
      version_service "$app" "$previous"
      keep="$new,$previous"
    else
      echo "$app-previous did not start: its pages go to the live app" >&2
    fi
  fi
  kubectl -n "$ns" delete service -l "tendline.app/version-of=$app,tendline.app/version notin ($keep)"
done
