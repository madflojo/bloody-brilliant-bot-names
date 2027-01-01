# Verification

Run `make verify-selector` with the same pinned Blood compiler, WASI toolchain, and
Node.js as the [usual checks](../README.md#build-from-source). The target
builds the native CLI and Wasm and runs [three checks](../tests/verify-selector.mjs).
The [Ubuntu build job](../.github/workflows/build.yml) runs this target after
the build and test step using the same artifacts.
The selector and fixtures were reviewed against main
`80d06e3ccef8155a702f5601d9fba1c3ba0ba8e7`.

## Choose checks for your change

- **Catalog or selector.** Run `make check`, `make tests`, and
  `make verify-selector`. Check name reachability across initial rolls and
  rerolls, exact output for reviewed entries, and fifth-slot placement for
  vetted sound-alikes. Exercise the built CLI with curated and unfamiliar jobs.
- **SDK or browser.** Use `make tests` to check the local Git SDK consumer with
  only Random granted. Use `make browser-tests` for the built Pages path,
  including offline keyboard submission, reroll after editing an unsubmitted
  choice, asset-load recovery, and storage checks.
- **Performance or delivery.** Use the [performance check](../README.md#performance-check)
  for native startup, Wasm setup and generation, and web bundle size. Follow
  the [delivery checks](DELIVERY.md#review-and-acceptance) for hosted builds
  and downloads.

## Finite traversal model

The model checks all 128 pairs of a start residue from 0 through 15 and
an odd stride from 1 through 15. For each pair, the first 16 steps visit
all 16 indexes. The loop is bounded by 16. If the 16 generated names have
distinct normalized keys and there are up to three curated keys, then
with `c` already selected, at least `16 − c` generated keys are available
to fill the remaining `5 − c` slots. An accepted sound-alike fills the last
slot early. Stride 0 from start 0 visits only index 0. Stride 2 visits the
eight even indexes.

## Checks against built artifacts

The Wasm campaign covers every entropy class for seven named fixtures and
makes two additional 32-bit boundary calls per fixture. The fixtures cover mixed, built-in, reviewed-only,
sound-only, and generated-only cues, including a near miss and a 64-byte
UTF-8 input. The checks verify five distinct names, curated order,
generated job fit, fifth-slot sound placement, and the byte limit.

For each fixture, the check derives the period as the least common
multiple of 16 and the nonempty curated and sound pool lengths. The
selector uses the seed to choose one of eight stride buckets and the
widened seed-plus-roll sum modulo each pool length to choose its start.
One seed per bucket and a full period of rolls therefore cover those
classes under the current formula. Revisit the calculation if the selector
changes how it uses entropy. The native CLI check makes one ordinary
invocation per fixture and verifies slot policy and UTF-8 line framing.
The arithmetic model does not establish Unicode behavior, data
distinctness for all job words, or compiled-code equivalence.

## Reproduce a failing check

In a disposable copy of the checkout, set `pattern_stride: 0` in
`src/themes/techbro.blood`, then run `make web` with the same toolchain. Run this
command on that rebuilt artifact.

```sh
node --test --test-name-pattern="compiled Wasm" tests/verify-selector.mjs
```

The Wasm check fails on a runtime trap when the repeated generated index
cannot fill five slots. Use an unmodified checkout for the passing run.

The zero-stride witness is `deploy` with seed 0 and roll 0. A separate
scratch build that inserted the sound-alike before the generated names
failed the slot policy on `cache` with the same seed and roll.

## Blood unit report

Run `make unit-report` to execute the Blood unit suite with fresh verdicts
and print the Markdown report. The Ubuntu job uses
`make tests UNIT_TEST_REPORT=1` to publish the same report to its GitHub
Actions job summary while running the usual checks.

The runner reports how many unit tests executed, passed, failed, skipped, or
were refused. The reachability section counts the handwritten functions that
Blood lists as related to unit tests in its dependency graph. It groups core
and theme logic separately from the CLI and Wasm adapters and lists functions
with no matching unit test. Generated catalogs and test helpers are excluded.

The report uses `blood test --list --all-reaching` to find related tests
without executing them. It measures static reachability. Report counts are
informational. Test failures and report tool errors fail the check.
See [the Blood 0.0.26 testing guide](https://github.com/anomalyco/blood/blob/v0.0.26/docs/guide/testing.md).
