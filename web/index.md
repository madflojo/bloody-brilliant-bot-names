# Bloody Brilliant Bot Names

[Pick a name in your browser][generator], install the CLI, or call the Blood SDK.
The generator returns five names per roll.

## Get the CLI

Sign in to GitHub and open a successful [main build][builds]. Find
**Artifacts** at the bottom of that run, then download and unzip the build
for your platform. Run the extracted binary directly to try a roll.

### macOS CLI

On Apple Silicon with macOS 15 or later, choose
`botnames-macos-arm64-<commit SHA>`. The unzipped artifact contains
`botnames-macos-arm64.tar.gz` and its `.sha256` file.

Keep both files in the same folder. This command extracts the archive
only if the checksum passes.

```sh
archive=botnames-macos-arm64.tar.gz
shasum -a 256 -c "$archive.sha256" &&
  tar -xzf "$archive"
```

The binary uses an ad hoc signature and ships without Apple notarization.
If Gatekeeper blocks it, [build from source](https://github.com/madflojo/bloody-brilliant-bot-names#build-from-source).

### Linux CLI and local web bundle

On Linux x86-64, choose `botnames-builds-<commit SHA>`. The unzipped
artifact contains the CLI archive and checksum, the website bundle,
and a Dockerfile.

In the unzipped folder, extract the archive if the checksum passes.

```sh
archive=botnames-linux-x86_64.tar.gz
sha256sum -c "$archive.sha256" &&
  tar -xzf "$archive"
```

For other platforms, see the project's [source build requirements](https://github.com/madflojo/bloody-brilliant-bot-names#build-from-source).

### Install on your PATH

Install only if you want to run `botnames` from other folders. In the
folder where you extracted it, run:

```sh
mkdir -p "$HOME/.local/bin"
install -m 755 botnames "$HOME/.local/bin/"
export PATH="$HOME/.local/bin:$PATH"
command -v botnames
```

The last command should print the installed path. Add the `export PATH`
line to your shell startup file if new terminals cannot find it.

## Run your first command

From the extracted folder, run:

```sh
./botnames lint
```

If you installed it on your PATH, use `botnames lint` from any folder.
Expect five distinct names, one per line. Another roll can reuse names.
Warnings and errors go to stderr.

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

In the [browser generator][generator], choose TechBro Rap, Food & Beverage, or
Cryptids and open **Browse cues**. For TechBro Rap you can also type a task
such as `CI doctor` and select a suggested cue such as `diagnose`.
Pass the resulting one-word cue to the CLI or TechBro SDK.

For tools and agents, the [bot type catalog][types] is JSON with TechBro job
descriptions and examples. The reviewed [TechBro][techbro], [Food][food],
and [Cryptids][cryptids] JSON catalogs are the source data for the active
name pools. TechBro includes canonical cues, aliases and search keywords.
Food and Cryptids list supported cues alongside their general pools.

The browser consumes generated [TechBro](techbro-cues.json),
[Food](food-cues.json), and [Cryptids](cryptid-cues.json) indexes. Those
files describe the deployed site's current cue lists. Their formats serve
the browser runtime and can change with it. For another revision, read the
source catalogs at that revision.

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

For a native preview, download `botnames-web.tar.gz` from the
[Linux and web artifact](#linux-cli-and-local-web-bundle). Use
`botnames-preview` from the same build's verified native archive. On
Apple Silicon, use that run's macOS artifact for the executable.

Put the executable and web archive in a fresh folder, then run:

```sh
mkdir site
tar -xzf botnames-web.tar.gz -C site
./botnames-preview site
```

Open [127.0.0.1:8000](http://127.0.0.1:8000/) and confirm you see five
Robotics names. Press Ctrl+C to stop. If port 8000 is busy, run
`./botnames-preview site 8001` and open [127.0.0.1:8001](http://127.0.0.1:8001/).

[container]: https://github.com/madflojo/bloody-brilliant-bot-names/pkgs/container/bloody-brilliant-bot-names-preview
[builds]: https://github.com/madflojo/bloody-brilliant-bot-names/actions/workflows/build.yml?query=branch%3Amain
[types]: https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/docs/bot-types.json
[techbro]: https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/data/techbro-names.json
[food]: https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/data/food-names.json
[cryptids]: https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/data/cryptid-names.json
[generator]: https://madflojo.github.io/bloody-brilliant-bot-names/
[sdk]: https://madflojo.github.io/bloody-brilliant-bot-names/docs/SDK.md
