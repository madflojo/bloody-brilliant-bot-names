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
  and descriptions without a usable word. A usable word contains a Unicode
  letter or an ASCII digit and is outside the common filler list. Allow a
  corrected submission.
- Match complete case-folded words against task cues. Strong cues identify
  jobs and weak cues count only alongside a strong cue in that category.
  Evaluate all matching categories. Rank eligible candidates by strongest
  task match, breadth of category matches, work-style fit, then catalog order. Select beast and mood independently.
- Return exactly three single-line names in theme order. Compare names after
  case folding and whitespace normalization. When a theme exhausts eligible
  candidates, choose the first content word after excluding common filler,
  general action verbs, and style cues. If the description contains only
  general verbs or style cues, use its first non-filler word. Shorten the
  word at a UTF-8 boundary to at most 24 bytes. Each theme has three distinct fallback alternatives, so no more
  than two earlier names can exclude one.
- A successful CLI invocation writes three lines. Invalid input writes an
  explanation to stderr with exit status 2. A browser input error leaves the
  form usable. An asset or runtime error asks the reader to reload.
- The WebAssembly adapter receives UTF-8 in a bounded input buffer and
  writes newline-delimited UTF-8 to a caller-supplied output buffer. The
  browser allocates disjoint 512-byte and 256-byte spans in module memory
  once using the Blood runtime allocator. The generator bounds the result to
  256 bytes including separators. The browser reads a fresh memory view
  after generation in case the module grows memory. It clears stale results
  before generation and shows a status message on failure. The adapter rejects overlong
  descriptions and checks the rendered size before copying. Its signed
  result is a byte count on success, -1 for invalid input, or -2 for an
  insufficient output buffer. The form enables submission only after load. The
  browser renders names as text and sends no requests during generation.

## Verification

Use the same reported fixtures at the CLI and WebAssembly boundaries.
Exercise task precedence, tone changes, fallback, collisions, UTF-8 limits,
and invalid-then-valid submissions. Verify keyboard operation, asset-load
recovery, absence of storage writes, and offline generation in a browser.
Measure native startup, browser startup and generation, and total asset size.
CI uses Ubuntu 24.04 on x86-64, checksum-verified tool downloads and
read-only repository access. Successful main builds publish commit-scoped
Linux x86-64 and static web archives. Pull-request builds run the same checks. A bad revision can be reverted without data migration.
