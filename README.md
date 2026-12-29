# Bloody Brilliant Bot Names

Describe what a bot does and how it works. Get three names in one run, with
a pun, a mythical beast, and an animal pairing. Both interfaces run on-device.

## Quickstart

Open the [browser app](https://madflojo.github.io/bloody-brilliant-bot-names/)
and describe your bot's job and working style. Generation works offline
after the page loads.

### macOS CLI

For Apple Silicon Macs running macOS 15 or later, download
`botnames-macos-arm64.tar.gz` and its `.sha256` file from
[GitHub Releases](https://github.com/madflojo/bloody-brilliant-bot-names/releases).
In the download directory, verify, extract, and run the archive contents.

```sh
shasum -a 256 -c botnames-macos-arm64.tar.gz.sha256 &&
  tar -xzf botnames-macos-arm64.tar.gz &&
  ./botnames "restores backups overnight and takes its time"
```

The binary uses an ad hoc signature. This release has no Developer ID
signature or Apple notarization. If Gatekeeper blocks it, build the CLI
locally using the instructions below.

### Linux CLI and local web bundle

Download the build artifact from a successful
[main build](https://github.com/madflojo/bloody-brilliant-bot-names/actions/workflows/build.yml?query=branch%3Amain).
Unzip it, then extract the Linux x86-64 CLI archive and run `./botnames`
as above. For the static web archive, serve its extracted directory over
loopback and open [localhost on port 8000](http://127.0.0.1:8000/).

```sh
python3 -m http.server --bind 127.0.0.1 8000
```

## Build from source

Use [Blood 0.0.25](https://github.com/anomalyco/blood/releases/tag/v0.0.25),
native Clang, a WebAssembly-capable Clang and `wasm-ld`, plus Node.js and
Python 3 for the parity tests. If the WebAssembly tools are separate from
your native compiler, set `WASM_CC` and `BLOOD_WASM_LD` to their full paths
before running Make.

```sh
make check
make tests
./build/botnames "caches API responses"
python3 -m http.server --directory build/site --bind 127.0.0.1 8000
```

Run `npm ci --ignore-scripts` and `make browser-tests` to test the built page
in an installed Google Chrome. Playwright is a development dependency only.

Edit [catalog.blood](catalog.blood) to add names or retag them. Dependabot
maintains Actions references and the browser-test dependency. For a Blood
or WASI SDK update, change the workflow's version and published checksum,
update the Blood package pin and this quickstart, and rerun both target
builds and tests.

See the [requirements](docs/PRD.md), [architecture](docs/ARCHITECTURE.md),
and [delivery plan](docs/DELIVERY.md).
