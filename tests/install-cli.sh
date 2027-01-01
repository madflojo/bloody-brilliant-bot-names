#!/bin/sh
set -eu

# Pass the verified v0.4.0 Linux release archive. Tests use it without networking.
archive=${1:?Pass botnames-linux-x86_64.tar.gz from the v0.4.0 release}
archive=$(cd "$(dirname "$archive")" && pwd)/$(basename "$archive")
test -f "$archive"
installer=$(cd "$(dirname "$0")/.." && pwd)/scripts/install-cli.sh

scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
mkdir "$scratch/stubs" "$scratch/downloads" "$scratch/home with spaces"
export HOME="$scratch/home with spaces" TMPDIR="$scratch/downloads"
export CLI_TEST_ARCHIVE="$archive" CLI_TEST_CURL_LOG="$scratch/curl.log"
export PATH="$scratch/stubs:/usr/bin:/bin"
notice_dir="$HOME/.local/share/botnames"

cat > "$scratch/stubs/curl" <<'SH'
#!/bin/sh
set -eu
test "$1" = -q
while [ "$#" -gt 1 ]; do
    if [ "$1" = --output ]; then
        output=$2
        shift
    fi
    shift
done
test "$1" = https://github.com/madflojo/bloody-brilliant-bot-names/releases/download/v0.4.0/botnames-linux-x86_64.tar.gz
printf 'download\n' >> "$CLI_TEST_CURL_LOG"
case "${CLI_TEST_DOWNLOAD:-ok}" in
    ok) cp -- "$CLI_TEST_ARCHIVE" "$output" ;;
    corrupt) printf 'corrupt\n' > "$output" ;;
    truncated) printf 'partial\n' > "$output"; exit 18 ;;
    interrupted) printf 'partial\n' > "$output"; kill -TERM "$PPID"; exit 18 ;;
esac
SH

cat > "$scratch/stubs/uname" <<'SH'
#!/bin/sh
if [ -n "${CLI_TEST_PLATFORM:-}" ]; then
    case "$1" in
        -s) printf '%s\n' "${CLI_TEST_PLATFORM%-*}" ;;
        -m) printf '%s\n' "${CLI_TEST_PLATFORM#*-}" ;;
        *) exit 2 ;;
    esac
else
    exec /usr/bin/uname "$@"
fi
SH
chmod +x "$scratch/stubs/curl" "$scratch/stubs/uname"

assert_clean() {
    test -z "$(find "$TMPDIR" -mindepth 1 -print -quit)"
    test -z "$(find "$HOME/.local/bin" -mindepth 1 -maxdepth 1 ! -name botnames -print -quit)"
    test -z "$(find "$notice_dir" -mindepth 1 -maxdepth 1 ! -name v0.4.0-NOTICES -print -quit)"
}

expect_failure() {
    if sh "$installer" > "$scratch/stdout" 2> "$scratch/stderr"; then
        printf 'Expected the installer to fail\n' >&2
        exit 1
    fi
    cmp "$scratch/installed" "$HOME/.local/bin/botnames"
    cmp "$scratch/notices" "$notice_dir/v0.4.0-NOTICES"
    assert_clean
}

sh "$installer" > "$scratch/stdout"
grep -Fq 'export PATH="$HOME/.local/bin:$PATH"' "$scratch/stdout"
test -x "$HOME/.local/bin/botnames"
tar -xOzf "$archive" -- botnames > "$scratch/installed"
cmp "$scratch/installed" "$HOME/.local/bin/botnames"
for member in LICENSE licenses/blood/LICENSE licenses/blood/THIRD-PARTY-NOTICES.md licenses/blood/UNICODE-LICENSE.txt; do
    printf '\n--- %s ---\n\n' "$member"
    tar -xOzf "$archive" -- "$member"
done > "$scratch/notices"
cmp "$scratch/notices" "$notice_dir/v0.4.0-NOTICES"
"$HOME/.local/bin/botnames" lint > "$scratch/names"
LC_ALL=C awk '/[^[:space:]]/ && !seen[tolower($0)]++ { count++ } END { exit !(NR == 5 && count == 5) }' "$scratch/names"
assert_clean

PATH="$HOME/.local/bin:$PATH" sh "$installer" > "$scratch/stdout"
cmp "$scratch/installed" "$HOME/.local/bin/botnames"
assert_clean

CLI_TEST_DOWNLOAD=corrupt expect_failure
grep -qi 'checksum' "$scratch/stderr"
CLI_TEST_DOWNLOAD=truncated expect_failure
grep -qi 'download' "$scratch/stderr"
CLI_TEST_DOWNLOAD=interrupted expect_failure

downloads=$(wc -l < "$CLI_TEST_CURL_LOG")
CLI_TEST_PLATFORM=Darwin-arm64 expect_failure
grep -qi 'macOS' "$scratch/stderr"
CLI_TEST_PLATFORM=Linux-aarch64 expect_failure
grep -qi 'Linux x86-64' "$scratch/stderr"
test "$(wc -l < "$CLI_TEST_CURL_LOG")" = "$downloads"

# Give a disposable installer a matching digest for a wrong member type.
mkdir -p "$scratch/wrong-member/botnames"
tar -czf "$scratch/wrong-member.tar.gz" -C "$scratch/wrong-member" botnames
wrong_digest=$(sha256sum "$scratch/wrong-member.tar.gz" | cut -d ' ' -f 1)
sed "s/^archive_sha256=.*/archive_sha256=$wrong_digest/" "$installer" > "$scratch/wrong-installer.sh"
installer="$scratch/wrong-installer.sh"
CLI_TEST_ARCHIVE="$scratch/wrong-member.tar.gz" expect_failure
grep -qi 'regular' "$scratch/stderr"

# Make the executable preflight fail after checksum and member checks succeed.
rmdir "$scratch/wrong-member/botnames"
printf '#!/bin/sh\nexit 7\n' > "$scratch/wrong-member/botnames"
tar -czf "$scratch/wrong-member.tar.gz" -C "$scratch/wrong-member" botnames
wrong_digest=$(sha256sum "$scratch/wrong-member.tar.gz" | cut -d ' ' -f 1)
sed "s/^archive_sha256=.*/archive_sha256=$wrong_digest/" "$installer" > "$scratch/failing-cli-installer.sh"
installer="$scratch/failing-cli-installer.sh"
CLI_TEST_ARCHIVE="$scratch/wrong-member.tar.gz" expect_failure
grep -qi 'could not run' "$scratch/stderr"

printf 'CLI installer checks passed.\n'
