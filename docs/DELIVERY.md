# Delivery plan

Ship the offline CLI and static browser app together in one focused PR. Use
two work items to track product behavior and build delivery. Track
catalog expansion separately from first-release acceptance.

| Work item | Owner | Start after | Acceptance evidence |
| --- | --- | --- | --- |
| [Offline naming on CLI and web](https://github.com/madflojo/bloody-brilliant-bot-names/issues/1) | Engineer | Independent review of the [PRD](PRD.md) and [architecture](ARCHITECTURE.md) | Run shared known-job, mixed-task, tone, fallback, duplicate, and invalid-input fixtures. Smoke-test both built interfaces. Test loading, results, errors, and retry with keyboard and assistive technology. Verify input stays on-device and record a representative first naming run before closing the issue. |
| [CI builds and artifact delivery](https://github.com/madflojo/bloody-brilliant-bot-names/issues/2) | Engineer | Align workflow checks with the reviewed architecture and the two build entry points | Hosted PR tests and builds pass on the proposed head. Use the GitHub-hosted Ubuntu 24.04 x86-64 runner for the Linux x86-64 CLI and static web bundle. Verify the pinned toolchain on that runner. Download the single artifact containing both archives from the successful run for the merged SHA. Run the CLI on Linux x86-64 and serve the extracted web bundle locally using the documented commands. GitHub accepts the Dependabot configuration for Actions and any other supported ecosystems used. |
| [Expand curated task coverage](https://github.com/madflojo/bloody-brilliant-bot-names/issues/3) | Project manager | Review starter sets for quality and gaps | Work toward 8–12 strong proposals per common category. Each proposed entry has a fitting theme and task tag, with duplicate and weak names removed during review. |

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
| Generator and catalog | Known job, overlapping jobs, independent tone cue, unsupported job with a leading style cue or trailing audience, mood-only correction, three distinct names, and bounded output. |
| CLI | Exact theme order, invalid input error and exit status, UTF-8 boundaries, and success after a corrected invocation. |
| WebAssembly and browser | Native parity, bounded output, unchanged undersized output buffer followed by success, distinct announcements for successive results, loading and readiness, JavaScript and Wasm load failure with reload recovery, keyboard and screen-reader feedback, corrected input, offline generation, and no storage writes. |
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
After merge, verify the default-branch SHA and hosted checks, smoke-test both
archives in the downloaded artifact from that run, and verify Dependabot recognition.
For public delivery, verify the Pages deployment and a real naming run.
Download `botnames-macos-arm64-<commit SHA>` from that same main run and
verify its archive and checksum on Apple Silicon. The release owner attaches
both files to the release for that commit and verifies the downloads.
Close the two release work items when their evidence is complete. Catalog
expansion is ongoing backlog.
