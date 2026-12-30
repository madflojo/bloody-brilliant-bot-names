# Bloody Brilliant Bot Names

Generate five names for bots and tools on your device, in the browser, at the terminal, or from a Blood app.

![Terminal demo showing five names for a code review bot](docs/assets/cli-demo.gif)

## Quickstart

[Try the generator](https://madflojo.github.io/bloody-brilliant-bot-names/) · [Install the CLI](#cli) · [Use the Blood SDK](#blood-sdk)

Try a roll directly from the extracted archive:

```console
$ ./botnames diff
Side by Side Syd
Diff Daddy
Diff Jam
Big Diff Energy
Diff Leopard
```

## CLI

Sign in to GitHub and open a successful [main build][builds]. Under **Artifacts**,
download and unzip the build for your platform. For tagged versions, see
[GitHub Releases](https://github.com/madflojo/bloody-brilliant-bot-names/releases).

### macOS CLI

Use the `botnames-macos-arm64-<commit SHA>` artifact on Apple Silicon with
macOS 15 or later. In the unzipped folder, run the checksum check and extract
only if it succeeds.

```sh
shasum -a 256 -c botnames-macos-arm64.tar.gz.sha256 &&
  tar -xzf botnames-macos-arm64.tar.gz
```

The binary uses an ad hoc signature and ships without Apple notarization.
If Gatekeeper blocks it, [build the CLI
from source](#build-from-source).

### Linux CLI and local web bundle

Use the `botnames-builds-<commit SHA>` artifact on Linux x86-64. In the
unzipped folder, verify the checksum and extract the archive.

```sh
sha256sum -c botnames-linux-x86_64.tar.gz.sha256 &&
  tar -xzf botnames-linux-x86_64.tar.gz
```

The same artifact includes `botnames-web.tar.gz` and a Dockerfile.

### Preview the website locally

Put the extracted `botnames-preview` for your platform and
`botnames-web.tar.gz` from the same build in a fresh directory.

```sh
mkdir site &&
  tar -xzf botnames-web.tar.gz -C site &&
  ./botnames-preview site
```

Open [127.0.0.1:8000](http://127.0.0.1:8000/). See the
[local web guide](https://madflojo.github.io/bloody-brilliant-bot-names/guide.html#run-the-web-bundle-locally)
for Docker and alternate ports.

### Install on your PATH

After extracting the CLI on macOS or Linux, run these commands from the extracted directory.

```sh
mkdir -p "$HOME/.local/bin" &&
  install -m 755 botnames "$HOME/.local/bin/botnames" &&
  export PATH="$HOME/.local/bin:$PATH"
```

If needed, add the `export PATH` line to your shell startup file for new terminals.

### CLI recipes

| I want to name… | Run after installing |
| --- | --- |
| A code review bot | `botnames diff` |
| A bot with a food pun | `botnames --theme food --style puns` |
| A sleepy robot | `botnames --theme robotics sleepy` |
| A triage bot with a cryptid theme | `botnames --theme cryptids triage` |
| A tool or file with a Docker-style identifier | `botnames --theme resource` |

Each command prints five names, one per line. Run `botnames --help` for
all options. Check that your destination accepts underscores in Resource names.

[builds]: https://github.com/madflojo/bloody-brilliant-bot-names/actions/workflows/build.yml?query=branch%3Amain

## Blood SDK

With [Blood 0.0.25](https://github.com/anomalyco/blood/releases/tag/v0.0.25),
create a new directory and save this `package.blood`. It pins the SDK revision
used by this example. The library uses local randomness and returns five
distinct Food & Beverage names.

```text
Package {
    name: "demo"
    entry: "demo.main"
    caps: [.Random, .Stdio]
    deps: [Dep {
        name: "botnames"
        source: .Git {
            url: "https://github.com/madflojo/bloody-brilliant-bot-names.git"
            rev: "d1859d87e68b4f09b88d9edd2a627936951e8009"
        }
        caps: [.Random]
    }]
}
```

Save this as `src/main.blood`.

```blood
namespace demo

pub fn main() -> u8 needs { std.sys.Random, std.sys.Stdio } fails { std.os.Errno, std.sys.IoError } {
    for name in botnames.default_names()? {
        std.sys.Stdio.write_out("$name\n")?
    }
    0
}
```

Fetch the dependency once, then build and run from the local cache.

```sh
blood pkg lock &&
  BLOOD_OFFLINE=1 blood build -o ./demo &&
  ./demo
```

See the [SDK guide](https://madflojo.github.io/bloody-brilliant-bot-names/docs/SDK.html)
for capability and error details.

## Browser

Open the [generator](https://madflojo.github.io/bloody-brilliant-bot-names/),
choose a theme, and select **Generate names**. It works offline after loading.

- **TechBro Rap** takes a job word. Type `diff` or search for a cue such as
  `CI doctor`. Use **Browse cues** to find more. To use a valid unlisted word,
  select **Roll anyway**. Use letters and optional digits, up to 64 UTF-8 bytes.
- **Robotics** takes a trait or **Surprise me**. See the [robotics notes](docs/ROBOTICS.md).
- **Food & Beverage** and **Polite Monsters & Cryptids** accept an optional job
  cue such as `triage`. A valid unfamiliar cue uses the general pool. For
  general Food rolls, choose **Mixed**, **Simple**, or **Puns**.
- **Resource names** generates lowercase `adjective_surname` identifiers.

**Reroll names** uses the last successful selection. Surrounding whitespace
and case do not affect job matching.

### Privacy

On the hosted page, the **Analytics** switch lives under **Privacy settings**
and starts off. Google Analytics uses cookies to count page views when enabled.
Job words and generated names stay on your device. Switching Analytics off
clears the project's analytics cookies. Other tabs pick up the change when
they resume or reload.

## Job cues and reviewed names

The [bot type catalog](docs/bot-types.json) maps 120 one-word cues to job
descriptions and public examples. The [active TechBro catalog](data/techbro-names.json)
holds the names used on rolls. The [earlier reviewed shortlist](docs/techbro-name-shortlist.json)
records the original review.

The [TechBro editorial library](docs/editorial/techbro-name-library.tsv)
contains 4,800 retained candidates, 40 per cue. Each tab-separated row
begins with the cue, followed by the names in editorial rank order. The
library is reference material for future selection.

Use the [project principles](docs/PRINCIPLES.md) to review names, themes,
and generator changes. A name can stand alone in a general pool. A cued
name should make its connection to the job clear on first read.

The blocking TechBro catalog test requires ten distinct reviewed names per
canonical cue across its curated and sound-alike pools. Aliases share their
canonical cue's pool. Reserve the sound-alike slot for vetted matches.

The [Food & Beverage catalog](data/food-names.json) requires at least 100
distinct reviewed general names and ten for each supported job cue. Run
`make update-food-names` after editing it to update the compiled catalog
and browser cue list. Both checks run offline.

The [Resource catalog](data/resource-names.json) defines the adjectives,
surnames, and excluded combinations. Run `make update-resource-names` after
editing it to refresh the compiled vocabulary.

The [Polite Monsters & Cryptids catalog](data/cryptid-names.json) contains at
least 100 distinct reviewed general names and ten per supported cue. Run
`make update-cryptid-names` after editing it to update the compiled catalog
and browser cue list.

## Tech stack

Keep the stack small. Prefer Blood for new logic and tooling when it fits.
Reuse the existing stack where it meets the need.

| Area | What we use |
| --- | --- |
| Generator and CLI | Blood. One generator and catalog serve the native CLI and the WebAssembly build. |
| Browser | Static HTML and CSS, JavaScript modules, and WebAssembly. Generation runs on-device. Google Analytics is optional on the hosted site. |
| Catalogs | Reviewed JSON in [`data/`](data/). Node.js scripts generate the Blood catalogs and browser cue indexes. |
| Local preview | Blood's pinned `http` package serves the static bundle. An optional local Docker image packages the Linux preview executable and web bundle. |
| Build and verification | Make, Clang and the WASI SDK. Node.js renders the static docs with markdown-it and tests the built interfaces. Blood tests the generator, Bloodwright runs browser tests in Chrome, and Python 3 drives selected CLI tests. |
| Delivery | GitHub Actions builds the CLI and static bundle. GitHub Pages serves the website. Dependabot checks npm and GitHub Actions updates. |

See [Build from source](#build-from-source) for tool versions and setup, and
the [architecture guide](docs/ARCHITECTURE.md) for runtime boundaries.

## Build from source

Use [Blood 0.0.25](https://github.com/anomalyco/blood/releases/tag/v0.0.25),
native Clang, a WebAssembly-capable Clang and `wasm-ld`, plus Node.js and
Python 3 for checks and tests. If the WebAssembly tools are separate from
your native compiler, set `WASM_CC` and `BLOOD_WASM_LD` to their full paths
before running Make.

```sh
npm ci --ignore-scripts
make check
make tests
./build/botnames cache
make preview
./build/botnames-preview build/site
```

Run `make browser-tests` to test the built page in an installed Google Chrome.
The Bloodwright runner requires Node.js 24.11
or a later 24 release, or Node.js 25.9 or later. It is used only for browser tests.

`make preview` fetches the locked Blood HTTP package on the first build.
See the [preview contract and rebuild steps](docs/ARCHITECTURE.md#local-web-preview)
for clean-checkout verification and the Docker build.

Edit [the TechBro name catalog](data/techbro-names.json) to add curated
names or vetted sound-alikes. Run `make update-techbro-names` to regenerate
the [compiled catalog](src/themes/techbro_catalog.blood). `make check` detects a stale projection.

Dependabot maintains Actions references and npm dependencies. For a Blood
or WASI SDK update, change the workflow's version and published checksum,
update the [workspace pin](workspace.blood) and this quickstart, and rerun
both target builds and tests. For Blood updates, also refresh the
[bundled notices](licenses/README.md).

See the [requirements](docs/PRD.md), [architecture](docs/ARCHITECTURE.md),
and [delivery plan](docs/DELIVERY.md).

## Performance check

Run `make build`, then `make -s performance-check` with the pinned
compiler on `PATH`. The Ubuntu PR job runs the same check on its built
artifacts and writes a job summary. The check fails if the sampled native
CLI or Wasm cases cannot run or return invalid results. Timings are
informational. The full bundle is measured for size. The existing browser
suite checks site startup and required assets.
Current PR runs also sample Resource names. The baseline below predates
that workload.

These are two consecutive local runs on Apple M2 arm64, macOS 26.6.2,
Node.js 26.15.0, Blood 0.0.25, and WASI SDK 30.0. The runtime source was
`4c69d81ea38723cee46a1c1cabc085ea91298be0`. CLI times include spawn to
exit for 30 fresh processes per cue per run, with the usual OS file cache.
Wasm setup measures one instantiation and initialization in Node per run.
Warm Wasm times are medians of seven batch means, with 1,000 warmup rolls
and 5,000 rolls per batch for each workload. Output checking runs outside
the timed intervals.

| Measure | First run | Repeat |
| --- | ---: | ---: |
| CLI `deploy` p50 / p95 | 1.62 / 3.95 ms | 1.80 / 2.40 ms |
| CLI `quasar` p50 / p95 | 1.59 / 1.88 ms | 1.60 / 1.64 ms |
| Wasm setup | 4.44 ms | 0.55 ms |
| Warm Wasm TechBro `deploy` | 3.60 µs/roll | 3.52 µs/roll |
| Warm Wasm TechBro `quasar` | 3.60 µs/roll | 3.62 µs/roll |
| Warm Wasm Robotics surprise | 1.16 µs/roll | 1.16 µs/roll |
| Warm Wasm Food general | 0.82 µs/roll | 0.82 µs/roll |
| Warm Wasm Cryptids general | 0.79 µs/roll | 0.78 µs/roll |

Uncompressed sizes were 351,669 bytes for the native CLI, 182,162 for
Wasm, and 375,103 for the full static bundle, including Wasm.

## License

The project source is available under the [MIT License](LICENSE). The native
CLI archives and the Pages and offline web bundles include `LICENSE` and the
upstream Blood and Unicode notices under `licenses/blood/`. See the
[notice sources and update instructions](licenses/README.md).

The [GitHub Invertocat](https://github.com/logos) is a GitHub trademark and links
to the project repository.
