# Bloody Brilliant Bot Names

Use the v0.4.0 CLI to generate five bot names at a time. It runs offline
after installation. You can also [generate names in your browser][generator]
or [use the Blood SDK][sdk].

## Get the CLI

Use the Linux installer on x86-64 or build from source on Apple Silicon.
The release files are public on [GitHub Releases][release].

### macOS CLI

On Apple Silicon with macOS 15 or later, build the CLI from the v0.4.0 tag.
Install [Blood 0.0.26][blood] and Clang first. The release download is
ad hoc signed and may be blocked by Gatekeeper because it is unnotarized.

```sh
git clone --depth 1 --branch v0.4.0 \
  https://github.com/madflojo/bloody-brilliant-bot-names.git &&
  cd bloody-brilliant-bot-names &&
  make cli &&
  ./build/botnames lint
```

### Linux CLI and local web bundle

On Linux x86-64, download and run the [v0.4.0 installer][linux-installer].
It verifies the release and installs into `~/.local/bin`. Tested on Ubuntu
24.04. No root access is needed.

```sh
(
  set -eu
  installer=$(mktemp)
  trap 'rm -f "$installer"' EXIT
  curl -fL -o "$installer" \
    'https://raw.githubusercontent.com/madflojo/bloody-brilliant-bot-names/fe374f4a8bc946ee9997e3a2651b3d5650886037/scripts/install-cli.sh'
  sh "$installer"
)
```

For the static web bundle, see [Run the Blood preview](#run-the-blood-preview).
For other platforms, see the [source build requirements][release-source].

## Run your first command

Run one of these after installation. From a source checkout, replace
`botnames` with `./build/botnames`.

Run without arguments for five random Robotics names.

```sh
botnames
```

Give it a job word for five TechBro Rap names.

```sh
botnames lint
```

Example output from `botnames lint`. Run the command again for another set.
Names can repeat across invocations.

```text
MC Warning as Error
Lint Trap Larry
Lint Bizkit
Lint With Receipts
Lint Eastwood
```

[Pick a theme](#pick-a-theme) · [Find a supported job](#find-job-cues) ·
[Let the generator choose](#let-the-generator-choose) ·
[Add a random suffix](#add-a-random-suffix) ·
[Read output and exit codes](#output-and-exit-codes) ·
[Get help](#troubleshoot-the-cli) · [Run locally](#run-the-web-bundle-locally)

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

Run `botnames --help` for usage and the current Robotics traits.

### Recipes by job

Square brackets mark optional arguments. Replace placeholders with your values.

- **`botnames`** · Robotics names with a mix of traits.
- **`botnames <job-word>`** · TechBro Rap names for the word you supply. Try
  `botnames diagnose`.
- **`botnames --theme robotics [trait]`** · A Robotics name set using one trait,
  such as `sleepy`. Omit the trait or pass `surprise` for a mix.
- **`botnames --theme food [job-word]`** · Food names for a job, such as `triage`.
  Omit the word for the general Mixed pool.
- **`botnames --theme food --style simple`** · General one-word Food names.
- **`botnames --theme food --style puns`** · General Food wordplay names.
- **`botnames --theme cryptids [job-word]`** · Cryptids names for a job, such as
  `triage`. Omit the word for general names.
- **`botnames --theme resource`** · Lowercase `adjective_surname` identifiers.

Example output from `botnames --theme robotics sleepy`.

```text
Sleepy Breazeal
Sleepy Brooks
Sleepy Čapek
Sleepy Devol
Sleepy Engelberger
```

Robotics traits are `sleepy`, `nimble`, `curious`, `steady`, `zippy`,
`bouncy`, `dramatic`, `fussy`, `goofy`, `grumpy`, `sneaky`, and `wobbly`.
Put the theme first. For Food, choose a job word or a general style by
using its corresponding command form.

### Find job cues

Use `--job` to require a reviewed match.

```sh
botnames --theme food --job triage
botnames --theme cryptids --job triage
botnames --theme techbro --job log
```

The last command selects the canonical TechBro cue `logs` through its
`log` alias. `--job` works only when the theme supports the cue or alias.
Robotics and Resource names have no job cues.

Run `botnames --list-jobs` to print the complete JSON catalog to stdout.
The following is valid, abbreviated output. The lists omit other entries.

```json
{
  "version": 1,
  "revision": 2979865089,
  "themes": {
    "techbro": [
      "diagnose",
      "logs",
      "triage"
    ],
    "robotics": [],
    "food": [
      "triage"
    ],
    "cryptids": [
      "triage"
    ],
    "resource": []
  },
  "jobs": [
    {
      "cue": "diagnose",
      "aliases": [],
      "hints": [
        "CI doctor"
      ]
    },
    {
      "cue": "logs",
      "aliases": [
        {
          "cue": "log",
          "themes": [
            "techbro"
          ]
        }
      ],
      "hints": []
    },
    {
      "cue": "triage",
      "aliases": [],
      "hints": []
    }
  ]
}
```

- `version` and `revision` are the schema version and a value derived from the
  catalog contents.
  The revision changes with the vocabulary and is separate from the CLI version.
- `themes` maps each theme to its supported canonical cues.
- `jobs` lists canonical cues, aliases with their supported themes, and
  search hints. Use `diagnose` as the argument for the hint `CI doctor`.

The [shared job catalog](job-cues.json) is also available as a file. In the
[browser generator][generator], use **Browse supported jobs** to find cues
by theme. See the [bot type catalog][types] for additional TechBro job
examples, or the reviewed [TechBro][techbro], [Food][food], and
[Cryptids][cryptids] catalogs for source data.

### Let the generator choose

Use `botnames --theme THEME --surprise` with any of the five theme IDs.

- **`techbro`** · A supported job, reported as `Job: <cue>` on stderr.
- **`robotics`** · A mix of traits, as with the bare `botnames` command.
- **`food`** · The general Mixed Food pool.
- **`cryptids`** · The general Cryptids pool.
- **`resource`** · The Resource name pool.

Example stdout from `botnames --theme techbro --surprise`.

```text
Drop the Double Bass
Doublemint Condition
Copycat Callback
Dedupe No Chill
No Cap Dedupe
```

The same command reported the selected job on stderr.

```text
Job: dedupe
```

Run the command again to let it choose again. To keep that job, pass it
explicitly, for example `botnames --theme techbro --job dedupe`.

### Add a random suffix

Append `--suffix` as the last argument of a naming command.

```sh
botnames --suffix
botnames lint --suffix
botnames --theme food --job triage --suffix
botnames --theme resource --suffix
```

Example output from the Resource command.

```text
merry_dijkstra-hm92j48ywawr
nifty_easley-4s8tbyqx1pk4
nimble_einstein-re4ps9dfjhwc
patient_engelbart-v1r8eqar9xa2
plucky_faraday-em27twk0n82f
```

Each name keeps its original spelling and gains a hyphen and 12 lowercase
Crockford Base32 characters. The suffix adds 60 random bits per name.
It reduces the chance of collisions but names can still repeat. Check
your destination’s allowed characters, length, and normalization. If
names must be unique, reserve the full name atomically in that namespace
and generate another candidate after an explicit conflict.

### Build the current CLI

In a fresh clone of the repository’s default branch, follow the
[source build requirements][current-source] and run `make cli`.
Run the resulting `./build/botnames` directly.

## Output and exit codes

- **`0`** — A naming command succeeded. Five UTF-8 names, one per line, on stdout.
  Notices go to stderr.
- **`0`** — `--list-jobs` or `--help` succeeded. JSON or help text on stdout,
  respectively. Use either flag on its own.
- **`2`** — The arguments, job word, trait, or explicit job selection were invalid.
  A correction or usage message on stderr. No names printed.
- **`1`** — The generator could not obtain randomness. A diagnostic on stderr. No
  names printed.

Treat any nonzero exit as failure, including system I/O errors. Keep
stderr separate when piping stdout into another tool.

## Troubleshoot the CLI

- **Command not found.** Try `"$HOME/.local/bin/botnames" lint` or
  [add the install folder to PATH](#install-on-your-path). In a source
  checkout, use `./build/botnames lint`.
- **Enter one job word.** Use Unicode letters and optional ASCII digits,
  with at least one letter. The input limit is 64 UTF-8 bytes before
  trimming. Try `lint` for a linting bot.
- **The theme does not support the selected job.** Run `botnames --list-jobs`
  and pick a cue supported by that theme. For example, replace
  `botnames --theme food --job lint` with
  `botnames --theme food --job triage`.
- **Unexpected general names.** With a positional job word, Food and
  Cryptids generate from the general pool and warn on stderr when there
  is no reviewed match. TechBro generates names using the unfamiliar word.
  Use [`--job`](#find-job-cues) to require a reviewed match.

## Use the Blood SDK

Follow the [Blood SDK quickstart][sdk] to generate five TechBro names for
`lint` from a Blood app. Use `botnames.default_names()?` for general Food
names.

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

[release]: https://github.com/madflojo/bloody-brilliant-bot-names/releases/tag/v0.4.0
[current-source]: https://github.com/madflojo/bloody-brilliant-bot-names#build-from-source
[release-source]: https://github.com/madflojo/bloody-brilliant-bot-names/tree/v0.4.0#build-from-source
[blood]: https://github.com/anomalyco/blood/releases/tag/v0.0.26
[linux-installer]: https://raw.githubusercontent.com/madflojo/bloody-brilliant-bot-names/fe374f4a8bc946ee9997e3a2651b3d5650886037/scripts/install-cli.sh
[container]: https://github.com/madflojo/bloody-brilliant-bot-names/pkgs/container/bloody-brilliant-bot-names-preview
[builds]: https://github.com/madflojo/bloody-brilliant-bot-names/actions/workflows/build.yml?query=branch%3Amain
[types]: https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/docs/bot-types.json
[techbro]: https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/data/techbro-names.json
[food]: https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/data/food-names.json
[cryptids]: https://github.com/madflojo/bloody-brilliant-bot-names/blob/main/data/cryptid-names.json
[generator]: https://madflojo.github.io/bloody-brilliant-bot-names/
[sdk]: docs/SDK.md
