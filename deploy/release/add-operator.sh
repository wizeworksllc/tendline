#!/usr/bin/env bash
# TEN-06, D-32: adds a console operator in one environment and emails them a
# "Set your password" link to that environment's console. Runs as a one-time
# Job from the API running there (task.sh). Signed in to the cluster first.
#
#   deploy/release/add-operator.sh <env> "<name>" <email> [platform_admin|platform_support]
#
# The name and address stay out of the repository and the logs. They are in
# the Job's spec, which deletes itself an hour after it ends.
set -euo pipefail
env="${1:?env}" name="${2:?name}" email="${3:?email}" role="${4:-platform_admin}"
here="$(cd "$(dirname "$0")" && pwd)"
bash "$here/task.sh" "$env" add-operator 300 -- \
  node packages/auth/src/add-operator-cli.ts "--name=$name" "--email=$email" "--role=$role"
