# Offline generator architecture

The CLI and browser each call the same Blood generator and read the same
bundled catalog, as required by [PRD-001](PRD.md). The CLI is a native
executable. The browser is a static page with a WebAssembly module and a small
JavaScript adapter. Job words remain in process memory.

## Build and runtime

1. Compile the shared Blood package for native and freestanding WebAssembly
   targets. This satisfies the shared-generator requirement and leaves one
   catalog to maintain. The build needs a pinned pre-alpha compiler and a
   WebAssembly-capable Clang and linker.
2. Implement separate native and browser generators. That would simplify the
   build but would duplicate ranking and fallback behavior, violating P-001.

Use option 1. Native and WebAssembly builds run the same catalog and
selector from Blood 0.0.25.

```mermaid
flowchart LR
    CLI["Native CLI"] --> CORE["Blood generator"]
    FORM["Static HTML form"] --> JS["JavaScript adapter"]
    JS --> WASM["WebAssembly adapter"]
    WASM --> CORE
    CORE --> DATA["Bundled name catalog"]
```

## Generator contract

- The Blood generator accepts one job word up to 64 UTF-8 bytes before
  trimming. It trims surrounding whitespace, applies Unicode case folding,
  and accepts only Unicode letters and digits 0–9, with at least one letter. Malformed
  UTF-8, internal separators, and punctuation are input errors.
- Return exactly five names in selection order. Draw up to three curated
  names first, then fill through the fourth slot from job-based patterns.
  For the fifth slot, try a vetted sound-alike for the exact normalized job
  word. The seed and roll pick the sound-alike. Use the next generated name
  if there is no match or the sound-alike duplicates an earlier name.
  Ignore case and whitespace when comparing names for uniqueness.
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
  Reroll retains that word while the field can contain an unsubmitted edit.
  Invalid input clears the list and previous roll and returns focus to the
  input. Asset or runtime errors leave the form disabled with reload
  guidance. Current results are announced through the status region.
- The zero-import WebAssembly adapter accepts a UTF-8 input span, an output
  span, a seed and a roll. It writes five LF-separated names without a final
  LF and returns the byte count. The output limit is 1,024 bytes. Invalid
  input returns -1 and insufficient space returns -2 without modifying the
  output. A later valid call on the same instance succeeds. The browser
  reads a fresh memory view and renders name strings as text.

## Verification

Exercise fixed-entropy order, curated and generated choices, UTF-8 limits,
and invalid-then-valid submissions. When changing names or patterns, compare
ordinary CLI rolls for curated and unfamiliar words. Verify offline keyboard submission,
reroll without reusing an edited draft, asset-load recovery, and absence of
storage writes in the browser.
Measure native startup, browser startup and generation, and total asset size.
CI builds the Linux CLI and static site on Ubuntu 24.04 x86-64. Browser
checks serve the built site under its GitHub Pages project path. The macOS 15
ARM64 job verifies the pinned compiler download, builds the native CLI,
and tests the extracted archive and checksum on the runner.

Successful `main` runs upload the Linux and web archives together and
upload the macOS archive and checksum as a separate, commit-scoped artifact.
They also deploy the checked static site to GitHub Pages after both build
jobs pass. Deployments run one at a time, retain queued jobs, and check the live
`main` ref immediately before publishing. Only the deployment job receives Pages and
identity-token write access. Pull requests use a read-only token. The release owner publishes
the verified macOS files from the main run for the release commit.

Revert a bad site revision through Git and deploy the new main build.
The application has no data migration.
