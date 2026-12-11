#!/usr/bin/env bash
# After a rollout (REL-09), from the repository root: each agency's staff app answers over HTTPS, the
# certificate check says yes for a known host and no for an unknown one, and
# an unknown host gets no certificate.
#
#   deploy/release/smoke.sh <env>
set -euo pipefail
env="$1"
ns="tendline-$env"
fail=0

# Every agency in tenants/ (the folders not starting with _).
slugs="$(for f in tenants/[!_]*/tenant.json; do node -p "JSON.parse(require('fs').readFileSync(process.argv[1], 'utf8')).slug" "$f"; done)"
first="$(echo "$slugs" | head -1)"

for slug in $slugs; do
  # A failed connection prints 000 and is a FAIL, not the end of the script.
  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 60 "https://app.$slug.$env.tendline.app/" || true)"
  case "$code" in
    200 | 307 | 308) echo "ok   app.$slug.$env.tendline.app answers $code" ;;
    *) echo "FAIL app.$slug.$env.tendline.app answers $code" >&2; fail=1 ;;
  esac
done

ask() {
  kubectl -n "$ns" exec deploy/api -- node -e \
    "fetch('http://127.0.0.1:4001/tls-ask?domain=$1').then(r=>console.log(r.status))"
}
# check <host> <expected status> <label>
check() {
  if [ "$(ask "$1")" = "$2" ]; then
    echo "ok   certificate check: $3"
  else
    echo "FAIL certificate check: $3" >&2
    fail=1
  fi
}
check "app.$first.$env.tendline.app" 200 "known host yes"
check "no-such-agency.$env.tendline.app" 404 "unknown host no"

if curl -s -o /dev/null --max-time 20 "https://no-such-agency.$env.tendline.app/"; then
  echo "FAIL an unknown host got a certificate" >&2
  fail=1
else
  echo "ok   unknown host gets no certificate"
fi

exit "$fail"
