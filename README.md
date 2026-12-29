# Bloody Brilliant Bot Names

Describe what a bot does and how it works. Get three names in one run, with
a pun, a mythical beast, and an animal pairing. Both interfaces run on-device.

## Quickstart

From a successful [main build](https://github.com/madflojo/bloody-brilliant-bot-names/actions/workflows/build.yml?query=branch%3Amain),
download the Linux x86-64 CLI or static web artifact. Unzip the Actions
download, then extract the `.tar.gz` inside it.

```sh
./botnames "restores backups overnight and takes its time"
```

For the web bundle, serve the extracted directory over loopback and open
[localhost on port 8000](http://127.0.0.1:8000/).

```sh
python3 -m http.server --bind 127.0.0.1 8000
```

## Build from source

Use [Blood 0.0.25](https://github.com/anomalyco/blood/releases/tag/v0.0.25),
native Clang, a WebAssembly-capable Clang and `wasm-ld`, and Node.js for the
parity tests. If the WebAssembly tools are separate from your native compiler,
set `WASM_CC` and `BLOOD_WASM_LD` to their full paths before running Make.

```sh
make check
make tests
./build/botnames "caches API responses"
python3 -m http.server --directory build/site --bind 127.0.0.1 8000
```

Edit [catalog.blood](catalog.blood) to add names or retag them. Dependabot
maintains Actions references. For a Blood or WASI SDK update, change the
workflow's version and published checksum, update the Blood package pin and
this quickstart, and rerun both target builds and tests.

See the [requirements](docs/PRD.md), [architecture](docs/ARCHITECTURE.md),
and [delivery plan](docs/DELIVERY.md).
