# Bloody Brilliant Bot Names

[Pick a name in your browser][generator], install the CLI, or call the Blood SDK.
The generator returns five names per roll.

## Get the CLI

Download the archive and its matching checksum from
[GitHub Releases v0.2.0][release]. You can download both while signed out.

### macOS CLI

Use these downloads on Apple Silicon with macOS 15 or later.

- [macOS archive][mac-archive]
- [macOS SHA-256 checksum][mac-checksum]

The binary uses an ad hoc signature and ships without Apple notarization.
If Gatekeeper blocks it, **[build from the v0.2.0 source][release-source]**
using a checkout of that tag.

Keep both downloads in the same folder. From that folder, verify and extract
the archive:

```sh
archive=botnames-macos-arm64.tar.gz
shasum -a 256 -c "$archive.sha256" &&
  tar -xzf "$archive"
```

### Linux CLI and local web bundle

Use these downloads on Linux x86-64. The CLI was tested on Ubuntu 24.04.

- [Linux archive][linux-archive]
- [Linux SHA-256 checksum][linux-checksum]

Keep both downloads in the same folder. From that folder, verify and extract
the archive:

```sh
archive=botnames-linux-x86_64.tar.gz
sha256sum -c "$archive.sha256" &&
  tar -xzf "$archive"
```

For the static web bundle, see [Run the Blood preview](#run-the-blood-preview).
For other platforms, see the [source build requirements][release-source].

## Run your first command

From the extracted folder, run:

```sh
./botnames lint
```

Expect five distinct names, one per line. Another roll can reuse names.
Warnings and errors go to stderr.

### Install on your PATH

To run `botnames lint` from any folder, optionally install it from the
extracted folder:

```sh
mkdir -p "$HOME/.local/bin"
install -m 755 botnames "$HOME/.local/bin/"
export PATH="$HOME/.local/bin:$PATH"
command -v botnames
```

The last command should print the installed path. Add the `export PATH`
line to your shell startup file if new terminals cannot find it.

## Pick a theme

Run `botnames --help` for options and preset Robotics traits.

### Recipes by job

- **TechBro Rap** is the default. Run `botnames diagnose` for a diagnostic bot.
- **Robotics** pairs a trait with a robotics surname. Try
  `botnames --theme robotics sleepy`. Omit the trait for a mix.
- **Food & Beverage** accepts an optional job cue, as in
  `botnames --theme food triage`. Use `botnames --theme food --style puns`
  for a general roll of food puns.
- **Cryptids** accepts an optional job cue. Try
  `botnames --theme cryptids triage`, or omit the cue for a general roll.
- **Resource names** returns lowercase `adjective_surname` identifiers.
  Run `botnames --theme resource`.

### Find job cues

In the [browser generator][generator], choose TechBro Rap, Food & Beverage,
or Cryptids and open **Browse supported jobs**. Filter by a job, alias, or
search hint. In TechBro Rap, type
`CI doctor` and select `diagnose` to generate names for that supported job.
If your TechBro word has no reviewed match, **Generate from my word**
builds names from the word you typed. Pass a supported one-word job cue
to the CLI or TechBro SDK to use a reviewed pool.

For tools and agents, the [bot type catalog][types] is JSON with TechBro job
descriptions and examples. The reviewed [TechBro][techbro], [Food][food],
and [Cryptids][cryptids] JSON catalogs are the source data for the active
name pools. TechBro includes canonical cues, aliases and search keywords.
Food and Cryptids list supported cues alongside their general pools.

Save the [shared job catalog](job-cues.json) for offline use, or read the
catalog bundled with your build using `botnames --list-jobs` or the Blood
SDK's `botnames.cue_catalog()`. Use `themes` to find canonical job cues
supported by each theme. Each `jobs` entry has a canonical `cue`, any
`aliases` with their supported themes, and `hints` for search. Robotics and
Resource have empty job lists. `CI doctor` is a search hint for `diagnose`.
The older browser indexes for [TechBro](techbro-cues.json),
[Food](food-cues.json), and [Cryptids](cryptid-cues.json) remain internal
formats.

Use `--job` for a choice from the catalog. An unsupported choice reports
an error before generating names.

```sh
botnames --theme food --job triage
```

### Let the generator choose

Choose any theme and press **Surprise me**. TechBro Rap shows the reviewed
job it picked. Reroll keeps the effective job, even if you edit the draft.
Press **Surprise me** again to draw a fresh set.

```sh
botnames --theme techbro --surprise
```

The CLI writes the five names to stdout and the TechBro job to stderr.
Use `robotics`, `food`, `cryptids`, or `resource` in the same command to
roll from that theme's default pool. These CLI options and the SDK functions
below require a build that includes the shared catalog and Surprise.

## Troubleshoot the CLI

- **Command not found.** From the extracted folder, use `./botnames lint`.
  For other folders, [check the PATH setup](#install-on-your-path).
- **Enter one job word.** Use letters and optional ASCII digits, including
  at least one letter, within 64 UTF-8 bytes. Enter `lint` for a linter bot.
  Invalid input exits with status 2.
- **Unexpected general names.** A valid unfamiliar TechBro job produces
  generated names. Food and Cryptids use their general pools and print a
  warning for an unfamiliar job. [Browse reviewed cues](#find-job-cues)
  for job-specific choices.

## Use the Blood SDK

Follow the [Blood SDK quickstart][sdk] to roll five TechBro names for
`lint` from a pinned Blood app. Use `botnames.default_names()?` for a
general Food & Beverage roll.

## Run the web bundle locally

### Build and run with Docker

With Docker running, start the published Linux amd64 preview. On Apple
Silicon, Docker Desktop runs the image through amd64 emulation.

```sh
docker run --pull always \
  --rm --init --read-only \
  --platform linux/amd64 \
  -p 127.0.0.1:8000:8000 \
  ghcr.io/madflojo/bloody-brilliant-bot-names-preview:main
```

Open [127.0.0.1:8000](http://127.0.0.1:8000/) to see five Robotics names.
Press Ctrl+C to stop. The image runs as a non-root user and the port is
bound to localhost.

The public [GHCR package][container] needs no registry sign-in. Its `:main`
tag points to the latest checked preview successfully published from `main`. To run the same image later, use the full image reference
with its digest from the summary of the [successful publishing run][builds]
in place of the tagged reference above.

### Run the Blood preview

For native preview or development builds, sign in to GitHub and open a
successful [main build][builds]. Under **Artifacts**, download
`botnames-builds-<commit SHA>` and unzip it for `botnames-web.tar.gz`.
Verify the appropriate native archive from the same run before extracting
`botnames-preview`. On Apple Silicon, use that run's
`botnames-macos-arm64-<commit SHA>` artifact for the executable.

Put the executable and web archive in a fresh folder, then run:

```sh
mkdir site
tar -xzf botnames-web.tar.gz -C site
./botnames-preview site
```

Open [127.0.0.1:8000](http://127.0.0.1:8000/) and confirm you see five
Robotics names. Press Ctrl+C to stop. If port 8000 is busy, run
`./botnames-preview site 8001` and open [127.0.0.1:8001](http://127.0.0.1:8001/).

[release]: https://github.com/madflojo/bloody-brilliant-bot-names/releases/tag/v0.2.0
[release-source]: https://github.com/madflojo/bloody-brilliant-bot-names/tree/v0.2.0#build-from-source
[mac-archive]: https://github.com/madflojo/bloody-brilliant-bot-names/releases/download/v0.2.0/botnames-macos-arm64.tar.gz
[mac-checksum]: https://github.com/madflojo/bloody-brilliant-bot-names/releases/download/v0.2.0/botnames-macos-arm64.tar.gz.sha256
[linux-archive]: https://github.com/madflojo/bloody-brilliant-bot-names/releases/download/v0.2.0/botnames-linux-x86_64.tar.gz
[linux-checksum]: https://github.com/madflojo/bloody-brilliant-bot-names/releases/download/v0.2.0/botnames-linux-x86_64.tar.gz.sha256
[container]: https://github.com/madflojo/bloody-brilliant-bot-names/pkgs/container/bloody-brilliant-bot-names-preview
[builds]: https://github.com/madflojo/bloody-brilliant-bot-names/actions/workflows/build.yml?query=branch%3Amain
[types]: https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/docs/bot-types.json
[techbro]: https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/data/techbro-names.json
[food]: https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/data/food-names.json
[cryptids]: https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/data/cryptid-names.json
[generator]: https://madflojo.github.io/bloody-brilliant-bot-names/
[sdk]: https://madflojo.github.io/bloody-brilliant-bot-names/docs/SDK.md
