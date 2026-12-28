#!/usr/bin/env bash
# The firewall (D-30) against the requests the apps really send, and the
# attacks it must still stop. Runs the (waf) snippet from the platform
# Caddyfile in the Caddy image, in front of a fixed "ok" answer.
#
#   bash deploy/images/caddy/waf-test.sh <image>
#
# Page review S42: a Next.js server action called with plain values posts JSON
# as text/plain, which the rule set refused (403). Opening a notice failed with
# "The Tendline API did not answer". Rule 900230 lets those through, as JSON.
set -euo pipefail

image="${1:?usage: waf-test.sh <caddy image>}"
here="$(cd "$(dirname "$0")" && pwd)"
caddyfile="$here/../../k8s/platform/base/caddy/Caddyfile"
work="$(mktemp -d)"
name="waf-test-$$"
port="${WAF_TEST_PORT:-18080}"
trap 'docker rm -f "$name" >/dev/null 2>&1 || true; rm -rf "$work"' EXIT

# The (waf) snippet, cut out of the real Caddyfile so the test can never drift from it.
snippet="$(awk '/^\(waf\) \{/{on=1} on{print; n+=gsub(/\{/,"{"); n-=gsub(/\}/,"}"); if(n==0) exit}' "$caddyfile")"
[ -n "$snippet" ] || { echo "No (waf) snippet in $caddyfile" >&2; exit 1; }
cat >"$work/Caddyfile" <<EOF
{
	order coraza_waf first
	admin off
	auto_https off
}

$snippet

:8080 {
	import waf
	respond "ok" 200
}
EOF

docker run -d --name "$name" -p "127.0.0.1:$port:8080" -v "$work:/etc/caddy:ro" "$image" caddy run --config /etc/caddy/Caddyfile >/dev/null
for _ in $(seq 1 30); do
  curl -s -o /dev/null "http://127.0.0.1:$port/" && break
  sleep 1
done

action=7f3a1c9e0b2d4f6a8c1e3b5d7f9a0c2e4b6d8f1a3c
plain="Content-Type: text/plain;charset=UTF-8"
failed=0
expect() {
  local want="$1" what="$2"
  shift 2
  local got
  got="$(curl -s -o /dev/null -w '%{http_code}' -X "${method:-POST}" "$@" "http://127.0.0.1:$port/notifications" || true)"
  if [ "$got" = "$want" ]; then echo "ok   $what ($got)"; else echo "FAIL $what: wanted $want, got $got"; failed=1; fi
}

# What the apps send.
expect 200 "server action, plain values" -H "Next-Action: $action" -H "$plain" --data '["53896ea7-15a9-4bdc-8ee3-466d1f7bfa00"]'
expect 200 "server action, note text" -H "Next-Action: $action" -H "$plain" --data '["She will pick a new time; we update the plan.",{"a":null,"b":[1,2]}]'
expect 200 "form server action" -H "Next-Action: $action" -F 'a=1'
expect 200 "JSON to the API" -H "Content-Type: application/json" --data '{"ids":["53896ea7-15a9-4bdc-8ee3-466d1f7bfa00"]}'

method=GET expect 200 "a page" -H "Accept: text/html"
for m in PUT PATCH DELETE; do method=$m expect 200 "$m to the API" -H "Content-Type: application/json" --data '{"note":"hi"}'; done

# What it must still stop.
method=TRACE expect 403 "a method no app uses"
expect 403 "text/plain without Next-Action" -H "$plain" --data '["x"]'
expect 403 "text/plain with a made-up Next-Action" -H "Next-Action: zzz" -H "$plain" --data '["x"]'
expect 403 "other type with Next-Action" -H "Next-Action: $action" -H "Content-Type: text/html" --data '["x"]'
expect 403 "SQL injection in a server action" -H "Next-Action: $action" -H "$plain" --data '["1 UNION SELECT password FROM users--"]'
expect 403 "script in a server action" -H "Next-Action: $action" -H "$plain" --data '["<script>alert(1)</script>"]'

exit "$failed"
