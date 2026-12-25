#!/usr/bin/env bash
# Records docs/images/demo.webp from a new local build. Needs Docker and nothing else.
# DOCKER_BUILD_FLAGS and DOCKER_RUN_FLAGS are passed to Docker, for example to limit it on a shared machine.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."

image="${DEMO_IMAGE:-lifeops-demo-record}"
trap 'docker image rm "$image"' EXIT

# git archive: only committed files reach the build, no local node_modules or settings.
# shellcheck disable=SC2086 # several flags are allowed
git archive HEAD | docker build ${DOCKER_BUILD_FLAGS:-} -f docs/demo/Dockerfile -t "$image" -
# shellcheck disable=SC2086
docker run --rm --init ${DOCKER_RUN_FLAGS:-} --user "$(id -u):$(id -g)" -v "$PWD/docs/images:/out" "$image"
