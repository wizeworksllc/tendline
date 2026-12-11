#!/usr/bin/env bash
# Runs a one-time Job from scratch and waits for it (REL-07). A Job cannot
# change once made, so the old one is deleted first. Fails, with the Job's
# output, when the Job fails or takes longer than the timeout.
#
#   deploy/release/run-job.sh <namespace> <job> <timeout seconds> -- <kubectl apply args>
set -euo pipefail
ns="$1" job="$2" timeout="$3"
shift 4

kubectl -n "$ns" delete job "$job" --ignore-not-found --wait=true >/dev/null
kubectl apply "$@"

deadline=$((SECONDS + timeout))
while :; do
  succeeded="$(kubectl -n "$ns" get job "$job" -o jsonpath='{.status.succeeded}')"
  failed="$(kubectl -n "$ns" get job "$job" -o jsonpath='{.status.conditions[?(@.type=="Failed")].status}')"
  if [ "$succeeded" = "1" ]; then
    echo "job $ns/$job complete"
    exit 0
  fi
  if [ "$failed" = "True" ] || [ "$SECONDS" -ge "$deadline" ]; then
    echo "job $ns/$job failed or timed out" >&2
    kubectl -n "$ns" logs "job/$job" --all-containers --tail=100 >&2 || true
    exit 1
  fi
  sleep 5
done
