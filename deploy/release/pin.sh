#!/usr/bin/env bash
# Writes the kustomizations a release applies, with every image pinned to its
# digest in the registry (REL-02). An image that was never built for this
# commit stops the release: staging and production deploy only what main built.
#
#   deploy/release/pin.sh <env> <commit> <registry>
# Writes deploy/k8s/releases/<env>/apps, deploy/k8s/releases/<env>/migrate,
# deploy/k8s/releases/<env>/seed (dev only) and deploy/k8s/releases/platform.
# Git ignores deploy/k8s/releases.
set -euo pipefail
env="$1" commit="$2" registry="$3"
name="${registry%%.*}"

# Every digest is looked up before anything is written, so a missing image
# stops the release here.
declare -A digests
for image in api worker staff field portal site console caddy; do
  d="$(az acr repository show -n "$name" --image "tendline-$image:$commit" --query digest -o tsv 2>/dev/null || true)"
  if [ -z "$d" ]; then
    echo "No image tendline-$image:$commit in $registry. Only commits built on main can be deployed." >&2
    exit 1
  fi
  digests[$image]="$d"
done

# image_entry <image>
image_entry() {
  # The overlays already name the registry; this swaps their tag for the digest.
  printf '  - name: %s/tendline-%s\n    digest: %s\n' "$registry" "$1" "${digests[$1]}"
}

out="deploy/k8s/releases"
mkdir -p "$out/$env/apps" "$out/$env/migrate" "$out/platform"

{
  printf 'apiVersion: kustomize.config.k8s.io/v1beta1\nkind: Kustomization\nresources:\n  - ../../../overlays/%s\nimages:\n' "$env"
  for app in api worker staff field portal site console; do image_entry "$app"; done
} > "$out/$env/apps/kustomization.yaml"

{
  printf 'apiVersion: kustomize.config.k8s.io/v1beta1\nkind: Kustomization\nresources:\n  - ../../../overlays/%s/migrate\nimages:\n' "$env"
  image_entry api
} > "$out/$env/migrate/kustomization.yaml"

# Only an environment with a seed overlay (dev) gets synthetic data.
if [ -d "deploy/k8s/overlays/$env/seed" ]; then
  mkdir -p "$out/$env/seed"
  {
    printf 'apiVersion: kustomize.config.k8s.io/v1beta1\nkind: Kustomization\nresources:\n  - ../../../overlays/%s/seed\nimages:\n' "$env"
    image_entry api
  } > "$out/$env/seed/kustomization.yaml"
fi

{
  printf 'apiVersion: kustomize.config.k8s.io/v1beta1\nkind: Kustomization\nresources:\n  - ../../platform/nonprod\nimages:\n'
  image_entry caddy
} > "$out/platform/kustomization.yaml"

echo "pinned $env to $commit"
