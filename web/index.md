# Bloody Brilliant Bot Names

[Pick a name in your browser][generator], install the CLI, or call the Blood SDK.
The generator returns five names per roll.

## Get the CLI

Use the Linux installer on x86-64 or build from source on Apple Silicon.
The files are public on [GitHub Releases][release].

### macOS CLI

On Apple Silicon with macOS 15 or later, build the CLI from the v0.3.0 tag.
Install [Blood 0.0.26][blood] and Clang first. The release download is
ad hoc signed and may be blocked by Gatekeeper because it is unnotarized.

```sh
git clone --depth 1 --branch v0.3.0 \
  https://github.com/madflojo/bloody-brilliant-bot-names.git &&
  cd bloody-brilliant-bot-names &&
  make cli &&
  ./build/botnames lint
```

### Linux CLI and local web bundle

On Linux x86-64, download and run the [v0.3.0 installer][linux-installer].
It verifies the release and installs into `~/.local/bin`. Tested on Ubuntu
24.04. No root access is needed.

```sh
(
  set -eu
  installer=$(mktemp)
  trap 'rm -f "$installer"' EXIT
  curl -fL -o "$installer" \
    'https://raw.githubusercontent.com/madflojo/bloody-brilliant-bot-names/50048c3beaee91fed20d7211b4e15b82b6f6640f/scripts/install-cli.sh'
  sh "$installer"
)
```

For the static web bundle, see [Run the Blood preview](#run-the-blood-preview).
For other platforms, see the [source build requirements][release-source].

## Run your first command

After installing on your PATH, run:

```sh
botnames lint
```

Expect five distinct names, one per line. Another roll can reuse names.
Warnings and errors go to stderr.

Run `botnames --list-jobs` to list job cues. The v0.3.0 installer requires
a job word or theme. [Build the current source](#build-the-current-cli)
to run `botnames` for five Robotics Surprise names, just like the
browser's first roll.

### Install on your PATH

For a macOS source build, copy the executable from the checkout:

```sh
mkdir -p "$HOME/.local/bin"
install -m 755 build/botnames "$HOME/.local/bin/"
```

If your current shell cannot find `botnames`, add the install folder to
`PATH`:

```sh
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

Save the [shared job catalog](job-cues.json) for offline use. Use `themes`
to find canonical job cues
supported by each theme. Each `jobs` entry has a canonical `cue`, any
`aliases` with their supported themes, and `hints` for search. Robotics and
Resource have empty job lists. `CI doctor` is a search hint for `diagnose`.

Install v0.3.0 or later for `--list-jobs`, `--job`, and `--surprise`.
For Blood apps, see [Discover jobs and roll a Surprise][sdk-cues].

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
roll from that theme's default pool.

### Add a random suffix

In the browser, select **Add a random suffix** before **Generate names**
or **Surprise me**. Reroll keeps the previous roll's setting and draws
fresh suffixes.

For the CLI, [build the current source](#build-the-current-cli)
before using `--suffix`. The v0.3.0 installer does not include this option.

```sh
./build/botnames --suffix
./build/botnames lint --suffix
./build/botnames --theme food --surprise --suffix
```

Each base name keeps its original spelling and gains a hyphen followed
by 12 lowercase Crockford base32 characters. The 60 random bits per name
reduce collisions. For draws with the same base name, the probability of
at least one suffix collision is at most 0.0000434% in one million draws
and 0.00434% in ten million. These bounds assume independent draws and a
destination that preserves all 12 suffix characters.

Check the destination's allowed characters, length and normalization rules.
If names must be unique, reserve each name atomically in its destination
namespace and retry after a conflict.

### Build the current CLI

In a fresh clone of the repository's current default branch, use Blood
0.0.26 and Clang to run `make cli`. Run the resulting `./build/botnames`
directly. See the [source build requirements][current-source].

## Troubleshoot the CLI

- **Command not found.** Run `"$HOME/.local/bin/botnames" lint` or
  [add the install folder to your PATH](#install-on-your-path).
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

[release]: https://github.com/madflojo/bloody-brilliant-bot-names/releases/tag/v0.3.0
[current-source]: https://github.com/madflojo/bloody-brilliant-bot-names#build-from-source
[release-source]: https://github.com/madflojo/bloody-brilliant-bot-names/tree/v0.3.0#build-from-source
[blood]: https://github.com/anomalyco/blood/releases/tag/v0.0.26
[linux-installer]: https://raw.githubusercontent.com/madflojo/bloody-brilliant-bot-names/50048c3beaee91fed20d7211b4e15b82b6f6640f/scripts/install-cli.sh
[container]: https://github.com/madflojo/bloody-brilliant-bot-names/pkgs/container/bloody-brilliant-bot-names-preview
[builds]: https://github.com/madflojo/bloody-brilliant-bot-names/actions/workflows/build.yml?query=branch%3Amain
[types]: https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/docs/bot-types.json
[techbro]: https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/data/techbro-names.json
[food]: https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/data/food-names.json
[cryptids]: https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/data/cryptid-names.json
[generator]: https://madflojo.github.io/bloody-brilliant-bot-names/
[sdk-cues]: https://madflojo.github.io/bloody-brilliant-bot-names/docs/SDK.html#discover-jobs-and-roll-a-surprise
[sdk]: https://madflojo.github.io/bloody-brilliant-bot-names/docs/SDK.md
