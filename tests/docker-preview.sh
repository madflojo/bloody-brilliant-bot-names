#!/bin/sh
set -eu

artifacts=${1:?Pass the directory containing the Linux and web packages}
archive=${2:-}
scratch=$(mktemp -d)
image="botnames-preview-test:${GITHUB_SHA:-$(basename "$scratch")}"
container=
cleanup() {
    if [ -n "$container" ]; then
        docker rm -f "$container" >/dev/null 2>&1 || true
    fi
    docker image rm "$image" >/dev/null 2>&1 || true
    rm -rf "$scratch"
}
trap cleanup EXIT

tar -xzf "$artifacts/botnames-linux-x86_64.tar.gz" -C "$scratch"
mkdir "$scratch/site"
tar -xzf "$artifacts/botnames-web.tar.gz" -C "$scratch/site"
cp "$artifacts/Dockerfile" "$scratch"

BOTNAMES_WEB_DIR="$scratch/site" BOTNAMES_PREVIEW_BIN="$scratch/botnames-preview" node --test tests/preview.mjs
docker build --platform linux/amd64 --tag "$image" \
    --label "org.opencontainers.image.source=${GITHUB_SERVER_URL:-https://github.com}/${GITHUB_REPOSITORY:-madflojo/bloody-brilliant-bot-names}" \
    --label "org.opencontainers.image.revision=${GITHUB_SHA:-$(git rev-parse HEAD)}" "$scratch"
if [ -n "$archive" ]; then
    # Exercise the serialized image that the publish job will load.
    image_id=$(docker image inspect --format '{{.Id}}' "$image")
    docker image save --output "$archive" "$image"
    docker image rm "$image" >/dev/null
    docker image load --input "$archive"
    test "$(docker image inspect --format '{{.Id}}' "$image")" = "$image_id"
fi
container=$(docker run --detach --init --read-only --platform linux/amd64 --publish 127.0.0.1::8000 "$image")
binding=$(docker port "$container" 8000/tcp)
case "$binding" in
    127.0.0.1:*) ;;
    *) printf 'Unexpected host binding: %s\n' "$binding" >&2; exit 1 ;;
esac
export BOTNAMES_PREVIEW_URL="http://$binding/" BOTNAMES_WEB_DIR="$scratch/site"
node --test tests/preview.mjs
./node_modules/.bin/bloodwright test --workers 1 --reuse-browser --filter "the first roll generates" tests/browser.mjs

docker stop --time 5 "$container" >/dev/null
status=$(docker wait "$container")
case "$status" in
    0|143) ;;
    *) printf 'Unexpected preview exit status: %s\n' "$status" >&2; exit 1 ;;
esac
