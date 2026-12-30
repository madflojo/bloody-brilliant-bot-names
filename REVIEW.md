# Review guide

Review the current revision against the [interface contracts](docs/ARCHITECTURE.md)
and the [delivery guide](docs/DELIVERY.md#review-and-acceptance). Choose the
checks below that cover the effect of the change.

| Change | What to check |
| --- | --- |
| Catalog or cue index | The reviewed source and generated Blood catalog and browser cue index agree. Inspect a known cue, a fallback, and reroll where relevant. Judge whether names fit the cue on first read and whether the roll has five distinct results. |
| Selector or theme | Check the shared rule in Blood and its observable output in the built CLI and Wasm. Preserve distinct assertions for ordering, cue fallback, validation, and reroll. A coverage count or a passing model alone does not exercise those contracts. |
| Native CLI | Verify success output and its line endings, stderr for diagnostics, and exit status. Exercise recovery with a valid invocation after an invalid one. |
| Wasm boundary | Exercise the compiled export with malformed UTF-8, input beyond the byte limit, and an undersized output buffer. Check the return code, unchanged output bytes on error, and successful reuse of the same instance. |
| Browser and privacy | Check the affected journey on the built site with the network blocked after startup. Cover keyboard interaction and status announcements where relevant. Reroll uses the last valid submission even after an unsubmitted edit. Keep job words and generated names out of network requests and persistent storage. If analytics changes, verify hosted-only page views, project-scoped cookies and browser privacy signals. |
| Toolchain, workflow, or release | Verify pins and checksums where affected. Check that the intended job ran and inspect the artifact from the tested revision. Verify the live Pages behavior or downloaded archive when the change ships through that surface. |

When a build adds or moves a required input, remove that input in a disposable
checkout with an existing artifact. Require a build failure with the cached
artifact still present.

When a refactor moves a check or changes its assertion, show that the new
test still detects the original failure. A deliberate break can help verify a
critical assertion. See [Verification](docs/VERIFICATION.md) for an example and
the limits of the selector model.

Tie findings to a file or behavior and explain the impact. Confirm fixes and
affected checks on the revision proposed for merge. Call out skipped or unrun
checks and distinguish a review result from hosted or shipped evidence.
