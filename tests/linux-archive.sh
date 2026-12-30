#!/bin/sh
set -eu

archive=${1:?Pass the Linux archive path}
if [ ! -f "$archive" ] || [ ! -f "$archive.sha256" ]; then
    printf 'Missing Linux archive or checksum: %s\n' "$archive" >&2
    exit 1
fi
archive_dir=$(cd "$(dirname "$archive")" && pwd)
archive_name=$(basename "$archive")
archive="$archive_dir/$archive_name"

checksum=$(cd "$archive_dir" && sha256sum -- "$archive_name")
if [ "$(cat "$archive.sha256")" != "$checksum" ]; then
    printf 'Linux archive checksum mismatch: %s\n' "$archive" >&2
    exit 1
fi
members=$(tar -tzf "$archive")
members=$(printf '%s\n' "$members" | LC_ALL=C sort)
expected='LICENSE
botnames
botnames-preview
licenses/
licenses/blood/
licenses/blood/LICENSE
licenses/blood/THIRD-PARTY-NOTICES.md
licenses/blood/UNICODE-LICENSE.txt'
if [ "$members" != "$expected" ]; then
    printf 'Unexpected Linux archive contents: %s\n' "$archive" >&2
    exit 1
fi

scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
tar -xzf "$archive" -C "$scratch"
sh tests/distribution-notices.sh "$scratch" "${2:-}"
cd "$scratch"

run_cli() {
    env -i PATH=/usr/bin:/bin ./botnames "$@"
}

five_distinct_names() {
    LC_ALL=C awk '/[^[:space:]]/ && !seen[tolower($0)]++ { count++ } END { exit !(NR == 5 && count == 5) }' "$1"
}

run_cli --help > help
grep -q 'botnames <job-word>' help
env -i PATH=/usr/bin:/bin ./botnames-preview --help | grep -q 'botnames-preview SITE'

run_cli diff > names
five_distinct_names names
grep -qi 'diff' names

run_cli --theme robotics sleepy > robotics
five_distinct_names robotics
test "$(grep -c '^Sleepy ' robotics)" = 5

status=0
run_cli 'two words' > invalid-out 2> invalid-err || status=$?
test "$status" = 2
test ! -s invalid-out
grep -q 'one job word' invalid-err
