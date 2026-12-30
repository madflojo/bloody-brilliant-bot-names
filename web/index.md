# Bloody Brilliant Bot Names

Generate five names for bots, agents, or tools. Use the [web generator](./),
a native CLI, or the [Blood SDK](docs/SDK.md). Generation runs on your device.

## Try a roll

In the [web generator](./), choose a theme and roll. For a code review
bot, choose **TechBro Rap** and use the cue `diff`. The browser can roll
and reroll offline after the site loads.

After [installing the CLI](#get-the-cli), run:

```sh
botnames diff
```

A successful roll prints five distinct names, one per line on stdout.
Names can repeat across separate rolls. Diagnostics go to stderr.
Invalid input exits with status 2.

## Get the CLI

[Download a current main build](https://github.com/madflojo/bloody-brilliant-bot-names/actions/workflows/build.yml?query=branch%3Amain)
from a successful GitHub Actions run. Sign in to GitHub, open its
**Artifacts** section, and unzip the artifact for your platform.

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

## Pick a theme

| Theme | Example | Input |
| --- | --- | --- |
| TechBro Rap | `botnames diff` | One job word such as `diff` or `cache`. Browse available cues on the website. |
| Robotics | `botnames --theme robotics sleepy` | A bot trait, or omit it for a surprise. |
| Food & Beverage | `botnames --theme food --style puns` | Pick `simple` or `puns` for a general roll, or use a job word such as `triage`. |
| Polite Monsters & Cryptids | `botnames --theme cryptids triage` | An optional job word. |
| Resource names | `botnames --theme resource` | No cue. Returns lowercase `adjective_surname` names. |

Run `botnames --help` for the full CLI syntax. The Blood SDK's
`botnames.default_names()` function rolls from the general Food & Beverage
pool. See the [SDK quickstart](docs/SDK.md) for a complete Blood app.

## Run the web bundle locally

Unzip the Linux and web build artifact, then unpack `botnames-web.tar.gz`.
Open a terminal in the extracted site directory and run:

```sh
python3 -m http.server --bind 127.0.0.1 8000
```

Open [localhost on port 8000](http://127.0.0.1:8000/). The web app runs
in your browser. See the [source repository](https://github.com/madflojo/bloody-brilliant-bot-names)
for build instructions and project details.
