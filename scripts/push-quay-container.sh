#!/usr/bin/env bash
# Publish the Containerfile image to Quay as a multi-architecture manifest.
#
# What this does
# --------------
# 1. Reads the semver from package.json (the "version" field).
# 2. Runs a single Podman build for linux/amd64 and linux/arm64. Using
#    `podman build --manifest <image:tag>` produces one local manifest list
#    whose digests reference per-architecture images (same approach that
#    completed successfully in this repo, e.g.:
#    podman build --platform linux/amd64,linux/arm64 -f Containerfile \
#      --manifest quay.io/zleblanc/candied-yaml:0.0.0 .).
# 3. Pushes that manifest to the registry twice: once as :<version> and
#    once as :latest so Quay shows both tags.
#
# Prerequisites
# ---------------
# - podman
# - node (only to read package.json)
# - `podman login quay.io` (or credentials via auth file / helper)
#
# Optional: override the destination image (default matches Quay repo name).
#   CONTAINER_IMAGE=quay.io/myorg/my-app ./scripts/push-quay-container.sh
#
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if ! command -v podman >/dev/null 2>&1; then
  echo "error: podman is required" >&2
  exit 1
fi
if ! command -v node >/dev/null 2>&1; then
  echo "error: node is required to read package.json" >&2
  exit 1
fi

IMAGE="${CONTAINER_IMAGE:-quay.io/zleblanc/candied-yaml}"
VERSION="$(node -e "process.stdout.write(require('./package.json').version)")"

echo "Using version from package.json: ${VERSION}"
echo "Image: ${IMAGE}"
echo "Building manifest ${IMAGE}:${VERSION} (linux/amd64, linux/arm64)..."
podman build \
  --platform linux/amd64,linux/arm64 \
  -f Containerfile \
  --manifest "${IMAGE}:${VERSION}" \
  .

echo "Pushing ${IMAGE}:${VERSION}..."
podman manifest push "${IMAGE}:${VERSION}" "docker://${IMAGE}:${VERSION}"

echo "Pushing ${IMAGE}:latest (same manifest)..."
podman manifest push "${IMAGE}:${VERSION}" "docker://${IMAGE}:latest"

echo "Done. Registry tags: ${VERSION}, latest"
