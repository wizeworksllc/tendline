#!/usr/bin/env bash
# REL-16: a request marked with a version reaches that version's app; a request
# for a version that is gone, or with no mark, reaches the live app, a server
# action's body included. Runs the (to_app) snippet from the platform Caddyfile
# in the Caddy image, in front of two small apps that say which one answered.
#
#   bash deploy/images/caddy/version-test.sh <image>
set -euo pipefail

image="${1:?usage: version-test.sh <caddy image>}"
here="$(cd "$(dirname "$0")" && pwd)"
caddyfile="$here/../../k8s/platform/base/caddy/Caddyfile"
work="$(mktemp -d)"
net="version-test-$$"
port="${VERSION_TEST_PORT:-18081}"
trap 'docker rm -f "$net-edge" "$net-live" "$net-old" >/dev/null 2>&1 || true; docker network rm "$net" >/dev/null 2>&1 || true; rm -rf "$work"' EXIT

# The (to_app) snippet, cut out of the real Caddyfile so the test can never drift from it.
snippet="$(awk '/^\(to_app\) \{/{on=1} on{print; n+=gsub(/\{/,"{"); n-=gsub(/\}/,"}"); if(n==0) exit}' "$caddyfile")"
[ -n "$snippet" ] || { echo "No (to_app) snippet in $caddyfile" >&2; exit 1; }
cat >"$work/Caddyfile" <<EOF
{
	admin off
	auto_https off
}

$snippet

:8080 {
	map {host} {ns} {
		default tendline-test
	}
	vars app field
	import to_app
}
EOF
cat >"$work/App" <<'EOF'
{
	admin off
	auto_https off
}
:80 {
	respond "{$WHO} {method} {http.request.body}"
}
EOF

old=aaaaaaaaaaaa1111111111111111111111111111
gone=bbbbbbbbbbbb2222222222222222222222222222

docker network create "$net" >/dev/null
# Docker's DNS answers these names the way the cluster's answers the Services.
docker run -d --name "$net-live" --network "$net" --network-alias field.tendline-test.svc.cluster.local \
  -e WHO=live -v "$work:/etc/app:ro" "$image" caddy run --config /etc/app/App --adapter caddyfile >/dev/null
docker run -d --name "$net-old" --network "$net" --network-alias "field-v${old:0:12}.tendline-test.svc.cluster.local" \
  -e WHO=old -v "$work:/etc/app:ro" "$image" caddy run --config /etc/app/App --adapter caddyfile >/dev/null
docker run -d --name "$net-edge" --network "$net" -p "127.0.0.1:$port:8080" \
  -v "$work:/etc/caddy:ro" "$image" caddy run --config /etc/caddy/Caddyfile >/dev/null
for _ in $(seq 1 30); do
  [ "$(curl -s "http://127.0.0.1:$port/" || true)" = "live GET " ] && break
  sleep 1
done

failed=0
expect() {
  local want="$1" what="$2"
  shift 2
  local got
  got="$(curl -s --max-time 10 "$@" || true)"
  if [ "$got" = "$want" ]; then echo "ok   $what ($got)"; else echo "FAIL $what: wanted '$want', got '$got'"; failed=1; fi
}

expect "live GET " "no version" "http://127.0.0.1:$port/today"
expect "old GET " "page move from the previous version" -H "X-Deployment-Id: $old" "http://127.0.0.1:$port/today"
expect "old GET " "script file of the previous version" "http://127.0.0.1:$port/_next/static/chunks/a.js?dpl=$old"
expect "old POST [\"note\"]" "server action from the previous version" -H "X-Deployment-Id: $old" -H "Next-Action: 7f3a1c9e" --data '["note"]' "http://127.0.0.1:$port/today"
expect "live POST [\"note\"]" "server action from a version that is gone" -H "X-Deployment-Id: $gone" -H "Next-Action: 7f3a1c9e" --data '["note"]' "http://127.0.0.1:$port/today"
expect "live GET " "page move from a version that is gone" -H "X-Deployment-Id: $gone" "http://127.0.0.1:$port/today"
expect "live GET " "a mark that is not a commit" -H "X-Deployment-Id: ../../api" "http://127.0.0.1:$port/today"

exit "$failed"
