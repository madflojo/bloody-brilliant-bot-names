# Bloody Brilliant Bot Names

Enter one job word and get five TechBro Rap bot names, from Diff Daddy
to Prod by Dre. The CLI and browser generate names on your device.

## Quickstart

Open the [browser app](https://madflojo.github.io/bloody-brilliant-bot-names/),
enter a job word such as `diff`, and select **Generate names**. Search
for cues by typing a word or phrase. For example, `CI doctor` suggests
`diagnose`. Choose a suggestion, open **Browse cues** to see the full list,
or submit an unfamiliar valid word
and select **Roll anyway**.
**Reroll names** uses the last successful selection. Generation and rerolls work
offline after the page loads. Enter letters and optional digits 0–9, up to
64 UTF-8 bytes. Surrounding whitespace and case do not affect matching.

On the hosted page, open **Privacy settings** in the footer to find the
**Analytics** switch. It starts off. Turning it on lets Google Analytics use
cookies to count page views.
Job words and generated names stay in the browser. Turning it off clears the
project’s analytics cookies. Other tabs pick up the change when they resume
or reload.

Run `./botnames diff` in a terminal. Each invocation draws five names.
For some job words, the fifth name is a vetted sound-alike. Try `diff`
for Diff Leopard or `slice` for Slice-T.

For [Robotics names](docs/ROBOTICS.md), choose **Robotics** in the browser
and pick a bot trait or **Surprise me**. In the CLI, try
`./botnames --theme robotics sleepy`, or omit the trait for a mix.

For **Food & Beverage**, leave the job blank and choose **Mixed**, **Simple**
(one-word food names), or **Puns**. Pick a cue such as `triage` for job-based
names. An unfamiliar job rolls from the general Mixed pool. Reroll keeps the
last submitted choice. In the CLI, try `./botnames --theme food`,
`./botnames --theme food triage`, or `./botnames --theme food --style puns`.
Use `--style simple` for Simple.

For **Polite Monsters & Cryptids**, leave the job blank for a mixed roll
or pick a cue such as `triage` from **Browse cues**. A valid unfamiliar job
gets a general roll. In the CLI, try `./botnames --theme cryptids` or
`./botnames --theme cryptids triage`.

For **Resource names**, choose the theme and generate five identifiers such
as `nimble_liskov` for local tools or files. In the CLI, use
`./botnames --theme resource`. Check that your destination accepts underscores
before using a name there.

### macOS CLI

For Apple Silicon Macs running macOS 15 or later, download the
`botnames-macos-arm64-<commit SHA>` artifact from a successful
[main build](https://github.com/madflojo/bloody-brilliant-bot-names/actions/workflows/build.yml?query=branch%3Amain).
Unzip it, then verify, extract, and run the archive contents. See
[GitHub Releases](https://github.com/madflojo/bloody-brilliant-bot-names/releases)
for versioned builds and their release notes.

```sh
shasum -a 256 -c botnames-macos-arm64.tar.gz.sha256 &&
  tar -xzf botnames-macos-arm64.tar.gz &&
  ./botnames diff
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
| Build and verification | Make, Clang and the WASI SDK. Blood tests the generator, Node.js tests the built interfaces, and Bloodwright runs browser tests in Chrome. Python's standard library serves the site locally. |
| Delivery | GitHub Actions builds the CLI and static bundle. GitHub Pages serves the website. Dependabot checks npm and GitHub Actions updates. |

See [Build from source](#build-from-source) for tool versions and setup, and
the [architecture guide](docs/ARCHITECTURE.md) for runtime boundaries.

## Blood SDK

Use [the SDK quickstart](docs/SDK.md) to call `botnames.default_names()`
from a Blood application. It returns five distinct Food & Beverage names.

## Build from source

Use [Blood 0.0.25](https://github.com/anomalyco/blood/releases/tag/v0.0.25),
native Clang, a WebAssembly-capable Clang and `wasm-ld`, plus Node.js and
Python 3 for checks and tests. If the WebAssembly tools are separate from
your native compiler, set `WASM_CC` and `BLOOD_WASM_LD` to their full paths
before running Make.

```sh
make check
make tests
./build/botnames cache
python3 -m http.server --directory build/site --bind 127.0.0.1 8000
```

Run `npm ci --ignore-scripts` and `make browser-tests` to test the built page
in an installed Google Chrome. The Bloodwright runner requires Node.js 24.11
or a later 24 release, or Node.js 25.9 or later. It is used only for browser tests.

Edit [the TechBro name catalog](data/techbro-names.json) to add curated
names or vetted sound-alikes. Run `make update-techbro-names` to regenerate
the [compiled catalog](src/themes/techbro_catalog.blood). `make check` detects a stale projection.

Dependabot maintains Actions references and the browser-test dependency. For a Blood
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
