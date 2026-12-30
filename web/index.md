# Bloody Brilliant Bot Names

Generate five names for bots, agents, or tools. Use the [web generator](./),
a native CLI, or the [Blood SDK](docs/SDK.md). Generation runs on your device.

- [Roll in a browser](#roll-in-a-browser)
- [Install the CLI](#get-the-cli) and [run your first command](#run-your-first-command)

## Roll in a browser

Open the [generator](./) and choose **Generate names**. **Robotics** starts
with **Surprise me** selected, so you get five names with a mix of traits
without typing. Choose **Reroll names** for another set.

For a roll with one trait, choose **Roll this example** under **Sleepy Asimov**.
The shortcut selects **Sleepy** and rolls five names with that trait.

To name your own bot, choose a theme and follow its input options.

- **TechBro Rap** takes one job word. Try `diff` for code review, or open
  **Browse cues**, select a word, and choose **Use cue** to roll. For a valid
  word without an exact cue, choose a suggestion or **Roll anyway**.
- **Food & Beverage** and **Polite Monsters & Cryptids** accept an optional
  job word. Leave it blank for general names. The Food theme also offers
  **Mixed**, **Simple**, and **Puns** for general rolls.
- **Robotics** takes a trait such as **Sleepy**. Choose **Surprise me** for
  a mix of traits.
- **Resource names** takes no input. Select the theme and choose
  **Generate names** for names such as `cozy_cerf`.

The generator can roll and reroll offline after the page loads.

## Get the CLI

[Download a current main build](https://github.com/madflojo/bloody-brilliant-bot-names/actions/workflows/build.yml?query=branch%3Amain)
from a successful GitHub Actions run. Sign in to GitHub, open its
**Artifacts** section, and unzip the artifact for
[Apple Silicon macOS](#macos-cli) or [Linux x86-64](#linux-cli-and-local-web-bundle).

### macOS CLI

Use `botnames-macos-arm64-<commit SHA>` on Apple Silicon with macOS 15 or
later. Run these commands in the unzipped directory:

```sh
shasum -a 256 -c botnames-macos-arm64.tar.gz.sha256 &&
  tar -xzf botnames-macos-arm64.tar.gz
```

The binary uses an ad hoc signature. If Gatekeeper blocks it,
[build the CLI from source](https://github.com/madflojo/bloody-brilliant-bot-names#build-from-source).

### Linux CLI and local web bundle

Use `botnames-builds-<commit SHA>` on Linux x86-64. Run these commands in
the unzipped directory:

```sh
sha256sum -c botnames-linux-x86_64.tar.gz.sha256 &&
  tar -xzf botnames-linux-x86_64.tar.gz
```

### Install on your PATH

From the extracted directory, install the binary for your user account:

```sh
mkdir -p "$HOME/.local/bin" &&
  install -m 755 botnames "$HOME/.local/bin/botnames" &&
  export PATH="$HOME/.local/bin:$PATH"
```

If needed, add the `export PATH` line to your shell startup file for new terminals.

## Run your first command

Run this command after installing the CLI.

```sh
botnames diff
```

One run returned these names.

```text
Diff Jam
Hunk Hogan
LL Cool Hunk
Too Much Diff
Diff Leopard
```

A successful roll prints five distinct names, one per line on stdout.
Names can repeat across runs. Warnings and errors appear on stderr.

## Pick a theme

| Theme | How to select it in the CLI | Input |
| --- | --- | --- |
| TechBro Rap | Default | A job word such as `diff` or `cache`. |
| Robotics | `--theme robotics` | An optional trait. Omit it for a mix of traits. |
| Food & Beverage | `--theme food` | An optional job word, or `--style simple` or `--style puns`. Omit both for a general roll. |
| Polite Monsters & Cryptids | `--theme cryptids` | An optional job word. Omit it for general names. |
| Resource names | `--theme resource` | No additional input. Returns lowercase `adjective_surname` names. |

### Recipes by job

| I want to name… | Run |
| --- | --- |
| A code review bot | `botnames diff` |
| A sleepy robot | `botnames --theme robotics sleepy` |
| A ticket triage bot with a food theme | `botnames --theme food triage` |
| A bot with a food pun | `botnames --theme food --style puns` |
| A ticket triage bot with a cryptid theme | `botnames --theme cryptids triage` |
| A tool or file with a Docker-style identifier | `botnames --theme resource` |

Run `botnames --help` for the full CLI syntax and available Robotics traits.
For an imported Blood app, start with the [SDK quickstart](docs/SDK.md).

## Troubleshoot the CLI

- **The shell reports `botnames: command not found`.** Run
  `command -v botnames` to check whether the binary is on your path. If it
  prints no path, [install the binary or restore the PATH entry](#install-on-your-path).
- **The CLI prints usage or asks for one job word.** TechBro Rap needs a
  word with at least one letter. Letters and digits `0–9` are valid, up to
  64 UTF-8 bytes. Try `botnames diff` for code review or
  `botnames --theme resource` for a roll without a word. Invalid input
  exits with status 2.
- **You're using a TechBro Rap word that has no exact cue.** The CLI still
  generates names for a valid word. For reviewed cues, use **Browse cues**
  under TechBro Rap in the browser.
- **The CLI reports no Food or Cryptids names for a job.** An unrecognized
  valid word returns five names from the general list and prints a warning.
  Try a cue from **Browse cues** in the corresponding browser theme for
  names tailored to the job.

## Run the web bundle locally

Download the [build artifacts](#get-the-cli) from the same
successful `main` run. Use the verified Linux x86-64 or Apple Silicon macOS
archive for the `botnames-preview` executable. Both platforms get the site
files from `botnames-web.tar.gz` in the Linux and web build artifact.

### Run the Blood preview

In a fresh directory with the extracted executable and the web archive, run:

```sh
mkdir site &&
  tar -xzf botnames-web.tar.gz -C site &&
  ./botnames-preview site
```

Open [127.0.0.1:8000](http://127.0.0.1:8000/) and choose **Generate names**.
Use `./botnames-preview site 8001` if port 8000 is busy, or press Ctrl+C to stop.
Use the extracted project bundle as the site directory.

### Build and run with Docker

Use the Linux and web build artifact for the `linux/amd64` image, including on
Docker Desktop with x86-64 emulation. From a fresh directory containing the
unzipped artifact, run:

```sh
sha256sum -c botnames-linux-x86_64.tar.gz.sha256 &&
  tar -xzf botnames-linux-x86_64.tar.gz &&
  mkdir site &&
  tar -xzf botnames-web.tar.gz -C site &&
  docker build --platform linux/amd64 -t botnames-preview . &&
  docker run --rm --init --read-only --platform linux/amd64 \
    -p 127.0.0.1:8000:8000 botnames-preview
```

On macOS, use `shasum -a 256 -c` for the checksum command. Open
[127.0.0.1:8000](http://127.0.0.1:8000/) and press Ctrl+C in Docker's
terminal when finished. Names are generated in the browser after the assets load.
