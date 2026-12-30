#!/bin/sh
set -eu

bundle=${1:?Pass a bundle archive or an unpacked bundle directory}
compiler_dir=${2:-}
if [ ! -d "$bundle" ]; then
    scratch=$(mktemp -d)
    trap 'rm -rf "$scratch"' EXIT
    tar -xzf "$bundle" -C "$scratch"
    bundle=$scratch
fi

check_file() {
    path=$1
    if [ ! -f "$bundle/$path" ]; then
        printf 'Missing distribution notice: %s\n' "$path" >&2
        exit 1
    fi
    cmp "$path" "$bundle/$path"
}

check_file LICENSE
for name in LICENSE THIRD-PARTY-NOTICES.md UNICODE-LICENSE.txt; do
    check_file "licenses/blood/$name"
    if [ -n "$compiler_dir" ]; then
        cmp "$compiler_dir/$name" "licenses/blood/$name"
    fi
done
if [ -n "$compiler_dir" ]; then
    version=$("$compiler_dir/blood" --version | awk 'NR == 1 { print $2 }')
    if [ "$version" != "$(cat licenses/blood/VERSION)" ]; then
        printf 'Blood %s does not match the pinned distribution notices.\n' "$version" >&2
        exit 1
    fi
fi
printf 'Distribution notices verified.\n'
