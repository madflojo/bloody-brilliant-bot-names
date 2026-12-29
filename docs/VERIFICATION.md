# Selector verification

Run `make verify-selector` with the same Blood 0.0.25, WASI toolchain, and
Node.js as the [usual checks](../README.md#build-from-source). The target
builds the native CLI and Wasm and runs [three checks](../tests/verify-selector.mjs).
The [Ubuntu build job](../.github/workflows/build.yml) runs this target after
the build and test step using the same artifacts.
The selector and fixtures were reviewed against main
`80d06e3ccef8155a702f5601d9fba1c3ba0ba8e7`.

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

The Wasm campaign checks 2,688 combinations and 14 additional 32-bit
boundary calls. The seven fixtures cover mixed, built-in, reviewed-only,
sound-only, and generated-only cues, including a near miss and a 64-byte
UTF-8 input. The checks verify five distinct names, curated order,
generated job fit, fifth-slot sound placement, and the byte limit.

The check requires the chosen period (48) to be a multiple of 16 and of
each nonempty fixture pool's length. This guards the fixture assumptions.
The entropy reduction also depends on the current selector formula, which
uses the seed to choose one of eight stride buckets and the widened
seed-plus-roll sum modulo each pool length to choose its start. One seed
per bucket and 48 consecutive roll values therefore cover these classes
under the inspected selector. Revisit the period and fixtures if pool
lengths or entropy use change. The native CLI check makes one ordinary
invocation per fixture and verifies slot policy and UTF-8 line framing.
The arithmetic model does not establish Unicode behavior, data
distinctness for all job words, or compiled-code equivalence.

## Reproduce a failing check

In a disposable copy of the checkout, set `pattern_stride: 0` in
`theme_techbro.blood`, then run `make web` with the same toolchain. Run this
command on that rebuilt artifact.

```sh
node --test --test-name-pattern="compiled Wasm" tests/verify-selector.mjs
```

The Wasm check fails on a runtime trap when the repeated generated index
cannot fill five slots. Use an unmodified checkout for the passing run.

The zero-stride witness is `deploy` with seed 0 and roll 0. A separate
scratch build that inserted the sound-alike before the generated names
failed the slot policy on `cache` with the same seed and roll.
