# Offline generator architecture

The CLI and browser each call the same Blood generator and read the same
bundled catalog, as required by [PRD-001](https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/docs/PRD.md). The CLI is a native
executable. The browser is a static page with a WebAssembly module and a small
JavaScript adapter. Job words remain in process memory.

## Build and runtime

1. Compile the shared Blood package for native and freestanding WebAssembly
   targets. This satisfies the shared-generator requirement and leaves one
   catalog to maintain. The build needs a pinned pre-alpha compiler and a
   WebAssembly-capable Clang and linker.
2. Implement separate native and browser generators. That would simplify the
   build but would duplicate ranking and fallback behavior, violating P-001.

Use option 1. The [root Blood package](https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/package.blood) contains the
[shared selector](https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/src/generator.blood) and [theme sources](https://github.com/madflojo/bloody-brilliant-bot-names/tree/main/src/themes).
It declares only local Random for the [Blood SDK](SDK.md). The [application package](https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/app/package.blood)
owns the [CLI entry point](https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/app/src/main.blood), the [Wasm adapter](https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/app/src/wasm.blood),
and their runtime capabilities and exports. The [workspace](https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/workspace.blood)
pins the Blood compiler for both packages. A separate Blood project grants
only Random to the SDK dependency and calls `default_names()` or
`techbro_names(job)`. The other imported functions serve the adapters
and may change independently of the SDK.

### Request paths

- **Browser**
  1. Static HTML form
  2. JavaScript adapter
  3. WebAssembly adapter
- **Native**
  1. Native CLI
- **Shared**
  1. Blood generator
  2. Bundled theme catalogs

The WebAssembly adapter and the native CLI both call the Blood generator.
The generator reads the bundled catalogs for TechBro Rap, Robotics,
Food & Beverage, Polite Monsters & Cryptids, and Resource names.

## Generator contract

- The Blood generator accepts one job word up to 64 UTF-8 bytes before
  trimming. It trims surrounding whitespace, applies Unicode case folding,
  and accepts only Unicode letters and digits 0–9, with at least one letter. Malformed
  UTF-8, internal separators, and punctuation are input errors.
- Return exactly five names in selection order. Draw up to three curated
  names from the combined built-in and reviewed pool for the exact normalized
  cue. A seed or reroll can reach any entry in that pool. Fill through the
  fourth slot from job-based patterns. For the fifth slot, try one vetted
  sound-alike for the exact cue. Use the next generated name if there is no
  match or the sound-alike duplicates an earlier name. Ignore case and
  whitespace when comparing names for uniqueness.
- Both builds run the same deterministic selector given a word, 32-bit seed,
  and 32-bit roll index. The seed picks a starting point and an odd stride
  through 16 generated patterns. Each reroll shifts the starting point.
  Production surfaces obtain seeds locally. The CLI draws a fresh seed on
  each invocation. The browser retains the seed and advances the roll for
  the last valid word without saving either outside the page.
- Invoke `botnames <job-word>`. Success writes five LF-terminated UTF-8 lines
  to stdout and exits 0. Invalid input and incorrect argument counts write
  a correction or usage message to stderr and exit 2. System failures exit
  unsuccessfully. `--help` prints usage and exits 0.
- The browser labels its job input and names the word in its results.
  It checks exact matches with the same Blood normalizer used for generation.
  Prefixes and keywords help find active jobs. **Browse supported jobs**
  lists them, and selecting a suggestion rolls that exact cue. For an
  unmatched valid TechBro word, **Generate from my word** explicitly
  accepts generated names based on that word. Reroll retains the word that produced results
  while the field can contain an unsubmitted edit.
  Invalid input clears the list and previous roll and returns focus to the
  input. Asset or runtime errors leave the form disabled with reload
  guidance. Current results are announced through the status region.
- The zero-import WebAssembly adapter accepts a UTF-8 input span, an output
  span, a seed and a roll. It writes five LF-separated names without a final
  LF and returns the byte count. The output limit is 1,024 bytes. Invalid
  input returns -1 and insufficient space returns -2 without modifying the
  output. A later valid call on the same instance succeeds. The browser
  reads a fresh memory view and renders name strings as text.

## Theme and catalog

[TechBro Rap](https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/src/themes/techbro.blood) supplies curated, sound-alike, and
generated pools to the shared selector. It also supplies the stride that
visits its generated patterns. The selector owns input validation, ordering,
uniqueness, fallback, and serialization. Both adapters use this theme.

The [TechBro name catalog](https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/data/techbro-names.json) holds ordered curated
and sound-alike pools, source labels, and aliases. Aliases share entries
while patterns use the caller's job word. Run `make update-techbro-names`
to regenerate [techbro_catalog.blood](https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/src/themes/techbro_catalog.blood). `make check` fails when the
projection differs. The same command projects active cues, aliases, and
search keywords into the bundled browser index. Names are single-line
strings of at most 204 UTF-8
bytes. The builds compile the projection into the binary and Wasm. The
[reviewed shortlist](https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/docs/techbro-name-shortlist.json) records an earlier review.

## Shared job catalog and Surprise

The reviewed theme data projects to one versioned job catalog. Its canonical
job lists declare theme support, including empty lists for Robotics and Resource.
Aliases declare which themes accept them. Search hints help users find a
canonical job. The browser loads the catalog independently of the first roll. The CLI and
SDK embed the same data and can read it offline.

The WebAssembly module and catalog carry a shared revision so the browser
can check that separately cached assets agree. A mismatch leaves the first
roll and legacy paths available and withholds the catalog-backed TechBro
Surprise. Existing browser indexes remain available during cache transitions.
Surprise chooses a canonical TechBro job from the seed once and preserves it
on reroll. Robotics, Food, Cryptids and Resource use their cue-free draws.
The browser keeps the seed and effective input with the accepted results.

## Optional random suffixes

Each opted-in roll decorates its completed base names with fresh entropy.
The CLI and SDK use the Blood Random provider. The browser draws separate
bytes using Web Crypto and passes them to a Wasm formatter. The formatter
returns only five suffixes in a 64-byte result. The browser appends them
after reading the base names, so the existing Wasm name buffer and selectors
continue to serve both formats. The browser enables the checkbox only when
its HTML, adapter, and Wasm module support suffixes.

## Robotics theme

[Robotics](https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/docs/ROBOTICS.md)
is the browser's default theme, with Surprise me selected. On the CLI, select
it with `--theme robotics`. It uses a second bounded Blood selector and the
additive `bot_generate_robotics` export.
The legacy CLI form and `bot_generate` export continue to select TechBro Rap.

## Food & Beverage theme

Food & Beverage is available in both adapters. Call `botnames --theme food`
for a general roll or pass a job word to choose an exact supported cue.
A blank input uses the general pool. A valid unmatched cue also uses the
general pool, with feedback in the browser status region or native stderr.
Food uses the same one-word normalizer and 64-byte input limit as TechBro Rap.
The additive `bot_generate_food` export follows the existing Wasm buffer
contract.

The [Food catalog](https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/data/food-names.json) supplies at least 100 reviewed
general names and ten per exact cue. `make update-food-names` projects
the pools into Blood and the cue list into the bundled site. The browser
can use the list without a network request once startup completes. Each
ordinary reroll shifts by four slots through its pool. All five names are
distinct, and each successive roll changes the set, including on counter wrap.

## Polite Monsters & Cryptids theme

Call `botnames --theme cryptids` for a general roll or pass a job word to use
an exact supported cue. The browser exposes the same optional cue list.
Valid unmatched cues use the general pool and report the fallback. The
`bot_generate_cryptids` export uses the existing Wasm buffer contract, with
an empty input slice for general rolls and the same 64-byte limit as Food.

The [reviewed catalog](https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/data/cryptid-names.json) supplies at least 100
distinct general names and ten per supported cue. `make update-cryptid-names`
projects the pools into Blood and the cue index into the bundled site. The
theme shares the seeded draw and reroll behavior with Food & Beverage.

## Local web preview

[The preview package](https://github.com/madflojo/bloody-brilliant-bot-names/tree/main/preview)
uses Blood's `http.serve_file` with a finite list of routes for the built
site. The [package lock](https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/preview/package.lock)
pins `http` and its dependencies to the Blood 0.0.26 release. The separate
package keeps those dependencies out of the generator and SDK.
`make preview` uses a separate temporary compiler store. The native
archive and the optional Docker image use the same preview source and
static web bundle.

`botnames-preview SITE [PORT]` serves a trusted, extracted bundle on
`127.0.0.1:8000` by default. GET and HEAD use the bundle's asset MIME types
with `nosniff`. Unknown paths and directory paths return 404. Write
methods return 405 for known routes. Blood rejects symlinked files under
the bundle. An invalid port or missing index exits 2. The Dockerfile
runs the Linux x86-64 binary as a non-root user and selects a container-wide
listener with `--container`. Publish that port to host loopback.

From a clean checkout, install the pinned Blood compiler, native Clang,
WASI SDK Clang and `wasm-ld`, and Node.js. Set `WASM_CC` and
`BLOOD_WASM_LD` to the WASI SDK binaries if they are separate from the native
compiler. The first build fetches the locked Node.js and Blood
dependencies. Preview and generation run locally once built.

```sh
npm ci --ignore-scripts
make web preview
node --test tests/preview.mjs
./build/botnames-preview build/site
```

On Linux x86-64 with Docker and Google Chrome available, assemble and
verify the same container inputs used by
[CI](https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/.github/workflows/build.yml).

```sh
make linux-archive
tar -czf build/botnames-web.tar.gz -C build/site .
sh tests/docker-preview.sh build
```

The Docker check builds and starts the image, compares served assets with
the archive, and rolls five distinct Robotics names after putting Chrome
offline. The first image build may pull the Ubuntu base image pinned in
the Dockerfile. See the [local web guide](https://madflojo.github.io/bloody-brilliant-bot-names/index.md#run-the-web-bundle-locally)
for commands that use downloaded artifacts.

## Verification

- **Offline generation.** The browser can roll and reroll names after the page
  loads. The native CLI generates names locally.
- **Consistent naming.** The CLI and browser use the same generator and
  catalogs. With the same inputs, including the seed and roll number, they
  return the same names in the same order.
- **Checked downloads.** GitHub Actions tests the Linux and macOS CLI archives
  and the web bundle. The [download guide](https://madflojo.github.io/bloody-brilliant-bot-names/guide.html#get-the-cli)
  shows how to check a native archive before extracting it.

For test commands and coverage, see [Contributor verification](https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/docs/VERIFICATION.md).
