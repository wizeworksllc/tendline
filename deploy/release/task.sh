#!/usr/bin/env bash
# Runs a one-time Job from the API that runs in <env> now: the same image,
# the same settings and Secrets (so the names Kustomize gave them always
# match), plus migrate-secrets (the owner's database address) and any other
# Secret named with --secret. Labelled tendline.app/role: task, which the
# namespace's network policies let reach the database and HTTPS.
#
#   deploy/release/task.sh <env> <job> <timeout seconds> [--secret <name>]... -- <command> [args...]
set -euo pipefail
env="${1:?env}" job="${2:?job}" timeout="${3:?timeout seconds}"
shift 3
secrets=(migrate-secrets)
while [ "$#" -gt 0 ] && [ "$1" != "--" ]; do
  case "$1" in
    --secret) secrets+=("${2:?secret name}"); shift 2 ;;
    *) echo "Unknown option: $1" >&2; exit 1 ;;
  esac
done
if [ "${1:-}" != "--" ] || [ "$#" -lt 2 ]; then echo "Give the command after --" >&2; exit 1; fi
shift
ns="tendline-$env"
here="$(cd "$(dirname "$0")" && pwd)"

api="$(kubectl -n "$ns" get deployment api -o jsonpath='{.spec.template.spec.containers[0]}')"
if [ -z "$api" ]; then echo "No API is running in $ns" >&2; exit 1; fi

file="$(mktemp)"
trap 'rm -f "$file"' EXIT
# JSON is valid input for kubectl apply, and JSON.stringify quotes every value.
node -e '
const [ns, job, api, secrets, ...command] = process.argv.slice(1);
const from = JSON.parse(api);
const labels = { "app.kubernetes.io/name": job, "app.kubernetes.io/part-of": "tendline", "tendline.app/role": "task" };
const envFrom = [...(from.envFrom ?? []), ...secrets.split(" ").map((name) => ({ secretRef: { name } }))];
process.stdout.write(JSON.stringify({
  apiVersion: "batch/v1",
  kind: "Job",
  metadata: { name: job, namespace: ns, labels },
  spec: {
    backoffLimit: 0,
    activeDeadlineSeconds: 1800,
    ttlSecondsAfterFinished: 3600,
    template: {
      metadata: { labels },
      spec: {
        restartPolicy: "Never",
        enableServiceLinks: false,
        automountServiceAccountToken: false,
        securityContext: { runAsNonRoot: true, runAsUser: 1000, runAsGroup: 1000, seccompProfile: { type: "RuntimeDefault" } },
        containers: [{
          name: job,
          image: from.image,
          command,
          envFrom,
          securityContext: { allowPrivilegeEscalation: false, readOnlyRootFilesystem: true, capabilities: { drop: ["ALL"] } },
          volumeMounts: [{ name: "tmp", mountPath: "/tmp" }],
          resources: { requests: { cpu: "50m", memory: "192Mi" }, limits: { memory: "768Mi" } },
        }],
        volumes: [{ name: "tmp", emptyDir: { sizeLimit: "64Mi" } }],
      },
    },
  },
}));
' "$ns" "$job" "$api" "${secrets[*]}" "$@" > "$file"

bash "$here/run-job.sh" "$ns" "$job" "$timeout" -- -f "$file"
kubectl -n "$ns" logs "job/$job"
