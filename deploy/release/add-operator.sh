#!/usr/bin/env bash
# TEN-06, D-32: adds a console operator in one environment and emails them a
# "Set your password" link to that environment's console. Runs a one-time Job
# from the API image already running there. Signed in to the cluster first.
#
#   deploy/release/add-operator.sh <env> "<name>" <email> [platform_admin|platform_support]
#
# The name and address stay out of the repository and the logs: they are only
# in the Job, which deletes itself an hour after it ends.
set -euo pipefail
env="${1:?env}" name="${2:?name}" email="${3:?email}" role="${4:-platform_admin}"
ns="tendline-$env"
here="$(cd "$(dirname "$0")" && pwd)"

image="$(kubectl -n "$ns" get deployment api -o jsonpath='{.spec.template.spec.containers[0].image}')"
if [ -z "$image" ]; then echo "No API is running in $ns" >&2; exit 1; fi

# JSON strings are valid YAML, so any name is safe in the manifest.
json() { node -e 'process.stdout.write(JSON.stringify(process.argv[1]))' "$1"; }

file="$(mktemp)"
trap 'rm -f "$file"' EXIT
cat > "$file" <<YAML
apiVersion: batch/v1
kind: Job
metadata:
  name: add-operator
  namespace: $ns
  labels:
    app.kubernetes.io/name: add-operator
    tendline.app/role: task
spec:
  backoffLimit: 0
  activeDeadlineSeconds: 300
  ttlSecondsAfterFinished: 3600
  template:
    metadata:
      labels:
        app.kubernetes.io/name: add-operator
        app.kubernetes.io/part-of: tendline
        tendline.app/role: task
    spec:
      restartPolicy: Never
      enableServiceLinks: false
      automountServiceAccountToken: false
      securityContext:
        runAsNonRoot: true
        runAsUser: 1000
        runAsGroup: 1000
        seccompProfile:
          type: RuntimeDefault
      containers:
        - name: add-operator
          image: $(json "$image")
          command: ["node", "packages/auth/src/add-operator-cli.ts", "--name=\$(OPERATOR_NAME)", "--email=\$(OPERATOR_EMAIL)", "--role=\$(OPERATOR_ROLE)"]
          env:
            - { name: OPERATOR_NAME, value: $(json "$name") }
            - { name: OPERATOR_EMAIL, value: $(json "$email") }
            - { name: OPERATOR_ROLE, value: $(json "$role") }
          envFrom:
            - configMapRef: { name: api-settings }
            - secretRef: { name: api-secrets }
            - secretRef: { name: migrate-secrets }
          securityContext:
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            capabilities:
              drop: ["ALL"]
          resources:
            requests: { cpu: 50m, memory: 128Mi }
            limits: { memory: 384Mi }
YAML

bash "$here/run-job.sh" "$ns" add-operator 300 -- -f "$file"
kubectl -n "$ns" logs job/add-operator
