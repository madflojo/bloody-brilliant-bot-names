#!/bin/sh
set -eu

archive=${1:?Pass the macOS archive path}
archive_name=$(basename "$archive")
if [ ! -f "$archive" ] || [ ! -f "$archive.sha256" ]; then
    printf 'Missing macOS archive or checksum: %s\n' "$archive" >&2
    exit 1
fi

archive_dir=$(cd "$(dirname "$archive")" && pwd)
(cd "$archive_dir" && shasum -a 256 -c "$archive_name.sha256")
# The executables, project license, and three upstream notice files are the payload.
test "$(tar -tzf "$archive" | awk '!/\/$/ { count++ } END { print count }')" = 6

scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
tar -xzf "$archive" -C "$scratch"
sh tests/distribution-notices.sh "$scratch" "${2:-}"
for binary in botnames botnames-preview; do
    test "$(lipo -archs "$scratch/$binary")" = arm64
    minimum=$(xcrun vtool -show-build "$scratch/$binary" | awk '$1 == "minos" {print $2}')
    signature=$(codesign --display --verbose=2 "$scratch/$binary" 2>&1 | sed -n 's/^Signature=//p')
    printf '%s macOS minimum: %s. Signature: %s.\n' "$binary" "$minimum" "$signature"
    test "$minimum" = 15.0
    test "$signature" = adhoc
done
"$scratch/botnames-preview" --help | grep -q 'botnames-preview SITE'

"$scratch/botnames" diff > "$scratch/actual"
test "$(wc -l < "$scratch/actual" | tr -d ' ')" = 5
test "$(LC_ALL=C sort -fu "$scratch/actual" | wc -l | tr -d ' ')" = 5
test "$(tail -n 1 "$scratch/actual")" = "Diff Leopard"

status=0
"$scratch/botnames" "two words" > "$scratch/invalid-out" 2> "$scratch/invalid-err" || status=$?
test "$status" = 2
test ! -s "$scratch/invalid-out"
test -s "$scratch/invalid-err"
