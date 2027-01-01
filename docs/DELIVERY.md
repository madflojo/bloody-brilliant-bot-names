# Delivery plan

## From idea to verified delivery

Use Project Blueprint to turn an idea or feedback into a change with a
clear outcome and proof that it works.

1. **Capture the outcome.** Record the idea, the problem it solves, and
   the relevant [principle](PRINCIPLES.md) or [requirement](PRD.md) in the
   smallest useful place, such as an existing issue or the PR.
2. **Choose the scope.** Identify an owner, what the user should observe,
   and how to check it. Update the owning requirement or
   [architecture contract](ARCHITECTURE.md) when it changes. Record a
   durable decision when the choice needs one. If an idea is deferred,
   record why and what would bring it back.
3. **Build and review.** Write the applicable acceptance checks before
   changing behavior. Have an independent reviewer check the approved
   scope and the exact candidate. Use the catalog review and offline
   checks that apply to the change.
4. **Verify delivery.** Link the merged checks and the observed result in
   the same issue or PR. For shipped CLI or website changes, verify the
   actual artifact or live page. Keep gaps and follow-up visible.

## First-release work items

These work items tracked the original offline CLI and static browser
release. The catalog remains an ongoing area of work.

| Work item | Owner | Start after | Acceptance evidence |
| --- | --- | --- | --- |
| [Offline naming on CLI and web](https://github.com/madflojo/bloody-brilliant-bot-names/issues/1) | Engineer | Independent review of the [PRD](PRD.md) and [architecture](ARCHITECTURE.md) | Run shared known-job, unfamiliar-word, reroll, duplicate, and invalid-input fixtures. Smoke-test both built interfaces. Test loading, results, errors, and retry with keyboard and assistive technology. Verify input stays on-device and record a representative first naming run before closing the issue. |
| [CI builds and artifact delivery](https://github.com/madflojo/bloody-brilliant-bot-names/issues/2) | Engineer | Align workflow checks with the reviewed architecture and the two build entry points | Hosted PR tests and builds pass on the proposed head. Use the GitHub-hosted Ubuntu 24.04 x86-64 runner for the Linux x86-64 CLI and static web bundle. Verify the pinned toolchain on that runner. Download the single artifact containing both archives from the successful run for the merged SHA. Run the CLI on Linux x86-64 and serve the extracted web bundle locally using the documented commands. GitHub accepts the Dependabot configuration for Actions and any other supported ecosystems used. |
| [Expand curated task coverage](https://github.com/madflojo/bloody-brilliant-bot-names/issues/3) | Project manager | Review starter sets for quality and gaps | Work toward 8–12 strong proposals per common category. Each proposed entry fits the TechBro Rap style and its job word, with duplicate and weak names removed during review. |

## Interfaces and functional tests

For each increment, settle its contract before writing production code. The
[architecture](ARCHITECTURE.md) owns the generator, native CLI, and browser
WebAssembly contracts. Agree on input, output, ordering, errors, bounds, and
retry behavior from each caller’s perspective. Review any material change to
a shared contract before building against it.

Write functional tests first at the affected entry point. Run the existing
baseline, capture a failing assertion for the intended behavior, make the
smallest change that passes, and rerun the functional and affected project
checks after refactoring. Record the command, revision or draft, assertion,
and outcome with the PR evidence. Cover representative success, invalid
input, edge limits, and regression cases across both built targets.

The core generator, CLI, and WebAssembly adapter were in progress before the
current test-first direction. Keep their original red-to-green evidence where
available. For behavior already implemented without recorded red evidence,
record the gap, add missing regression coverage, and use a temporary negative
control where it can show that the regression test detects the failure.
Keep that evidence distinct from original test-first development. From this
checkpoint onward, run and verify the failing functional test before every
new behavior or fix.

## Progression and regression coverage

Use the existing test runner and CI. Define each case against the contract
before implementing its behavior. Run cases for pending behavior in a visible
progression group. Report the case name, expected failure, and pending behavior
for each failure. Progression assertion failures may be non-blocking while
the behavior is pending. Missing runs, build failures, fixture or runner
errors, and failed required acceptance checks block delivery.

| Boundary | Planned functional cases |
| --- | --- |
| Generator and catalog | Known and unknown words, fixed-entropy selection, five distinct names, a curated/generated mix, word validation, and bounded output. |
| CLI | Five ordered lines, invalid input error and exit status, UTF-8 boundaries, and success after a corrected invocation. |
| WebAssembly and browser | Native parity, bounded output, unchanged undersized output buffer followed by success, distinct announcements for successive results and reroll of the last valid word, loading and readiness, JavaScript and Wasm load failure with reload recovery, keyboard and screen-reader feedback, corrected input, offline generation, and no browser storage writes for job words or generated names. |
| Hosted delivery | Required checks on PR head, merged default-branch run, smoke checks of both archives in the single downloaded artifact, and recognized Dependabot configuration. Check the native Apple Silicon archive and checksum and the Pages project path. |

As behavior lands, move the same passing case into blocking regression coverage.
Keep one definition and one active group per case. A failing regression blocks
the change. A progression failure must stay visible and attributable to planned
behavior. Never skip a case silently or move a failing regression back to
progression. Required acceptance cases block the relevant merge or issue-closure checkpoint.

## Review and acceptance

Review the design and the exact PR head independently from implementation.
Fix supported findings and rerun affected checks. Before merging, verify
independent review, hosted CI, and all release behavior acceptance cases
against the candidate head, including keyboard behavior and screen-reader
behavior where a screen reader is available. Record any coverage gap.
After merge, verify the default-branch SHA and hosted checks. Smoke-test the
affected downloads from that run. When a change affects the website, verify
the Pages deployment and a real naming run. When it affects the macOS CLI,
download `botnames-macos-arm64-<commit SHA>` and verify its archive and
checksum on Apple Silicon. Verify Dependabot recognition when its
configuration or supported ecosystems change.
For a versioned CLI release, the release owner attaches both files to the
release for that commit and verifies the downloads.
See the [build workflow](../.github/workflows/build.yml) for artifact and
deployment gates. To roll back a site change, revert it in Git and verify
the Pages deployment from the new main commit.
Catalog expansion remains ongoing.
