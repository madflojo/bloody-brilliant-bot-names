# Offline generator architecture

The CLI and browser each call the same Blood generator and read the same
bundled catalog, as required by [PRD-001](PRD.md). The CLI is a native
executable. The browser is a static page with a WebAssembly module and a small
JavaScript adapter. Descriptions remain in process memory.

## Build and runtime

1. Compile the shared Blood package for native and freestanding WebAssembly
   targets. This satisfies the shared-generator requirement and leaves one
   catalog to maintain. The build needs a pinned pre-alpha compiler and a
   WebAssembly-capable Clang and linker.
2. Implement separate native and browser generators. That would simplify the
   build but would duplicate ranking and fallback behavior, violating P-001.

Use option 1. A Blood 0.0.25 prototype returned the same result on Apple
Silicon and in Node's WebAssembly runtime using an isolated WASI SDK 30.
The application still needs end-to-end verification.

```mermaid
flowchart LR
    CLI["Native CLI"] --> CORE["Blood generator"]
    FORM["Static HTML form"] --> JS["JavaScript adapter"]
    JS --> WASM["WebAssembly adapter"]
    WASM --> CORE
    CORE --> DATA["Bundled name catalog"]
```

## Generator contract

- Accept up to 512 UTF-8 bytes. Reject malformed UTF-8, overlength input,
  and descriptions without a job word. Tokenize on non-alphanumeric
  characters and exclude common filler, style cues, and recognized style phrases. For fallback,
  prefer the first eligible token after a recognized task verb, such as
  “reconcile” or “reconciles.” Treat introductory words like “helps” as
  filler. Treat “for” as the start of a trailing audience after a subject
  word or an action that already identifies a catalog job. “Caching for
  volunteers” retains “caching.” A generic verb such as “checks” still needs
  a job word, so “checks for backups” retains “backups.” A leading “for”
  clause ends at its first comma or a “the bot” marker after at least one
  audience word. Without either boundary, use the short general and
  catalog-action lists to locate the job after “for” or “helps.” For
  unfamiliar clause structures, the token-based heuristic can retain
  audience words. Common modifiers such as “overlapping” do not become the
  topic. A description containing only
  filler, style cues, or general verbs prompts for a job.
- Match complete case-folded words against task cues. The catalog owns each
  job's action forms. Each action form also counts as a strong cue for the
  same job. Weak cues count only alongside a strong cue in that category.
  Rank candidates by strongest task match, breadth of category matches,
  work-style fit, then catalog order. Select beast and mood independently.
- Return exactly three single-line names in theme order. Normalize case and
  whitespace before checking uniqueness. If a curated pool is exhausted,
  capitalize and shorten the selected job word to 24 bytes at a UTF-8
  boundary and try the theme's three distinct alternatives. At most two
  earlier names can exclude one. Curated names are tested at up to 70 bytes
  before adding a mood (at most 8 bytes including the space). Each fallback
  pattern adds at most 16 bytes. All three names and two LF separators fit
  within the 256-byte serialization limit.
- Invoke the CLI as `botnames "describe the job and working style"`. Success
  exits 0 and writes exactly three LF-terminated UTF-8 lines in theme order.
  Invalid input or an incorrect argument count exits 2 and writes a correction
  to stderr. An output failure exits unsuccessfully. `--help` prints usage
  and exits 0.
- The browser starts with a disabled form and visible retry guidance even
  if the entry script cannot download. The entry script announces loading
  and catches JavaScript dependency, WebAssembly initialization, and runtime
  errors. After initialization, it enables the form and announces readiness.
  An input error keeps the form usable and focuses the description. An asset
  or runtime error leaves the form disabled with reload guidance.
- Initialize the freestanding module, call its constructor hook if exported,
  then read the input and output limits and allocate disjoint spans with the
  Blood runtime allocator. The adapter accepts byte lengths, writes three
  LF-separated names without a trailing LF, and returns the written byte
  count. Invalid input returns -1 and insufficient output space returns -2.
  Neither error writes the output span. A later valid call on the same
  instance succeeds. After generation the browser reads a fresh memory view
  and renders complete names as text. The status region includes the names
  for assistive technology so successive results have distinct messages.
  Generation sends no requests.

## Verification

Use the same reported fixtures at the CLI and WebAssembly boundaries.
Exercise task precedence, tone changes, fallback, collisions, UTF-8 limits,
and invalid-then-valid submissions. Verify keyboard operation, asset-load
recovery, absence of storage writes, and offline generation in a browser.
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
