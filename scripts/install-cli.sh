#!/bin/sh
set -eu
umask 077

version=v0.4.0
archive_name=botnames-linux-x86_64.tar.gz
archive_sha256=339a0f6de04873409b75a49261abbdeb6b41c4181c7fe37de74c53729829ed9e
release_url=https://github.com/madflojo/bloody-brilliant-bot-names/releases/download
source_url=https://github.com/madflojo/bloody-brilliant-bot-names/blob/v0.4.0/README.md#build-from-source

fail() {
    printf '%s\n' "$*" >&2
    exit 1
}

case "$(uname -s):$(uname -m)" in
    Linux:x86_64) ;;
    Darwin:*) fail "This installer supports Linux x86-64. For macOS, see $source_url" ;;
    *) fail "This installer supports Linux x86-64. For other platforms, see $source_url" ;;
esac

case "${HOME:-}" in
    /*) ;;
    *) fail 'Set HOME to an absolute path before running the installer.' ;;
esac

bin_dir="$HOME/.local/bin"
destination="$bin_dir/botnames"
notice_dir="$HOME/.local/share/botnames"
notice_path="$notice_dir/$version-NOTICES"
download_dir=$(mktemp -d)
binary_stage=
notice_stage=

cleanup() {
    rm -rf -- "$download_dir"
    if [ -n "$binary_stage" ]; then rm -rf -- "$binary_stage"; fi
    if [ -n "$notice_stage" ]; then rm -f -- "$notice_stage"; fi
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM

archive="$download_dir/$archive_name"
curl -q --fail --silent --show-error --location --proto '=https' --proto-redir '=https' \
    --connect-timeout 15 --max-time 120 --output "$archive" "$release_url/$version/$archive_name" ||
    fail "Could not download the botnames $version Linux release archive."
actual=$(sha256sum < "$archive")
[ "${actual%% *}" = "$archive_sha256" ] ||
    fail 'The release archive checksum did not match.'

extract_regular() {
    member=$1
    listing=$(LC_ALL=C tar -tvzf "$archive" -- "$member") ||
        fail "Expected one regular $member member in the release archive."
    printf '%s\n' "$listing" | awk 'NR == 1 && /^-/ { regular = 1 } END { exit !(NR == 1 && regular) }' ||
        fail "Expected one regular $member member in the release archive."
    tar -xOzf "$archive" -- "$member"
}

mkdir -p -- "$bin_dir"
if [ -L "$destination" ] || { [ -e "$destination" ] && [ ! -f "$destination" ]; }; then
    fail "Cannot replace $destination with the CLI."
fi

# Stage on the destination filesystem so the final rename is atomic.
binary_stage=$(mktemp -d "$bin_dir/.botnames.XXXXXX")
extract_regular botnames > "$binary_stage/botnames"
chmod 755 "$binary_stage/botnames"
"$binary_stage/botnames" --help >/dev/null ||
    fail 'The downloaded executable could not run on this system.'

mkdir -p -- "$notice_dir"
notice_stage=$(mktemp "$notice_dir/.notices.XXXXXX")
for member in LICENSE licenses/blood/LICENSE licenses/blood/THIRD-PARTY-NOTICES.md licenses/blood/UNICODE-LICENSE.txt; do
    printf '\n--- %s ---\n\n' "$member" >> "$notice_stage"
    extract_regular "$member" >> "$notice_stage"
done
chmod 644 "$notice_stage"
mv -fT -- "$notice_stage" "$notice_path"
mv -fT -- "$binary_stage/botnames" "$destination"

printf 'Installed botnames %s (Linux x86-64) at %s\n' "$version" "$destination"
printf 'License notices are available at %s\n' "$notice_path"
if [ "$(command -v botnames || :)" != "$destination" ]; then
    printf '%s\n' 'To use this install in your current shell, run export PATH="$HOME/.local/bin:$PATH"'
fi
printf '%s\n' 'Run botnames lint to generate five names.'
