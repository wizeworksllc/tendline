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
#    The copy stays until the next release replaces it. Its pods have the
#    lowest priority (tendline-previous), so they never keep the new release
#    from starting on a full node.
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

# version_of <deployment>: its pods' version label, or nothing.
version_of() {
  kubectl -n "$ns" get deployment "$1" -o jsonpath='{.spec.template.metadata.labels.tendline\.app/version}' 2>/dev/null || true
}

# keep_previous <deployment> [api url]: copies the running deployment to <deployment>-previous.
keep_previous() {
  kubectl -n "$ns" get deployment "$1" -o json | jq --arg n "$1-previous" --arg api "${2:-}" '
    {
      apiVersion, kind,
      metadata: { name: $n, labels: (.metadata.labels + { "app.kubernetes.io/name": $n }) },
      spec: (.spec
        | .replicas = 1
        | .template.spec.priorityClassName = "tendline-previous"
        | .selector.matchLabels["app.kubernetes.io/name"] = $n
        | .template.metadata.labels["app.kubernetes.io/name"] = $n
        | if $api == "" then . else
            .template.spec.containers[0].env = ([(.template.spec.containers[0].env // [])[] | select(.name != "TENDLINE_API_URL")] + [{ name: "TENDLINE_API_URL", value: $api }])
          end)
    }' | kubectl -n "$ns" apply -f -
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

# The API first: the previous web apps call it.
running="$(version_of api)"
if [ -n "$running" ] && [ "$running" != "$new" ]; then
  keep_previous api
  kubectl -n "$ns" get service api -o json | jq '
    {
      apiVersion, kind,
      metadata: { name: "api-previous", labels: { "app.kubernetes.io/name": "api-previous" } },
      spec: { selector: { "app.kubernetes.io/name": "api-previous" }, ports: .spec.ports }
    }' | kubectl -n "$ns" apply -f -
fi

for app in $fronts; do
  running="$(version_of "$app")"
  if [ -z "$running" ]; then
    echo "$app: no version label yet, so no previous slot this release"
  elif [ "$running" = "$new" ]; then
    echo "$app: already on $new; the previous slot stays as it is"
  else
    # The web app reaches the API at http://api/api/v1 (each overlay's <app>-settings).
    keep_previous "$app" "http://api-previous/api/v1"
  fi

  previous="$(version_of "$app-previous")"
  version_service "$app" "$new"
  keep="$new"
  if [ -n "$previous" ] && [ "$previous" != "$new" ]; then
    version_service "$app" "$previous"
    keep="$new,$previous"
  fi
  kubectl -n "$ns" delete service -l "tendline.app/version-of=$app,tendline.app/version notin ($keep)"
done
