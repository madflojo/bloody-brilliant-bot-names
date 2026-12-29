# Delivery plan

Ship the offline CLI and static browser app together in one focused PR. Use
two work items to track product behavior and build delivery. Track
catalog expansion separately from first-release acceptance.

| Work item | Owner | Start after | Acceptance evidence |
| --- | --- | --- | --- |
| [Offline naming on CLI and web](https://github.com/madflojo/bloody-brilliant-bot-names/issues/1) | Engineer | Independent review of the [PRD](PRD.md) and [architecture](ARCHITECTURE.md) | Run shared known-job, mixed-task, tone, fallback, duplicate, and invalid-input fixtures. Smoke-test both built interfaces. Test loading, results, errors, and retry with keyboard and assistive technology. Verify input stays on-device and record a representative first naming run before closing the issue. |
| [CI builds and artifact delivery](https://github.com/madflojo/bloody-brilliant-bot-names/issues/2) | Engineer | Align workflow checks with the reviewed architecture and the two build entry points | Hosted PR tests and builds pass on the proposed head. Use the GitHub-hosted Ubuntu 24.04 x86-64 runner for the Linux x86-64 CLI and static web bundle. Verify the pinned toolchain on that runner. Download both artifacts from the successful run for the merged SHA. Run the CLI on Linux x86-64 and serve the extracted web bundle locally using the documented commands. GitHub accepts the Dependabot configuration for Actions and any other supported ecosystems used. |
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

First-release work already in progress includes the core generator, native
CLI, and WebAssembly adapter. Preserve recorded test-first evidence where it
exists. Identify implemented paths whose first test order is unverified.
For a new path without test-first evidence, use a clean baseline to run and
verify its failing functional test before implementing the path for delivery.
Keep prototype checks, characterization checks, and red-to-green evidence
distinct. Capture a red functional test before every remaining behavior fix.

## Progression and regression coverage

Use the existing test runner and CI. Define each case against the contract
before implementing its behavior. Run cases for pending behavior in a visible
progression group. Report the case name, expected failure, and pending behavior
for each failure. Progression assertion failures may be non-blocking while
the behavior is pending. Missing runs, build failures, fixture or runner
errors, and failed required acceptance checks block delivery.

| Boundary | Planned functional cases |
| --- | --- |
| Generator and catalog | Known job, overlapping jobs, independent tone cue, unsupported job with a leading style cue, three distinct names, and bounded output. |
| CLI | Exact theme order, invalid input error and exit status, UTF-8 boundaries, and success after a corrected invocation. |
| WebAssembly and browser | Native parity, output limit and repeated submission, loading and load failure, keyboard and assistive-technology feedback, corrected input, offline generation, and no storage writes. |
| Hosted delivery | Required checks on PR head, merged default-branch run, smoke checks of both downloaded artifacts, and recognized Dependabot configuration. |

As behavior lands, move the same passing case into blocking regression coverage.
Keep one definition and one active group per case. A failing regression blocks
the change. A progression failure must stay visible and attributable to planned
behavior. Never skip a case silently or move a failing regression back to
progression. Required acceptance cases must pass before the associated issue closes.

## Review and acceptance

The independent reviewer reviews the design and the exact PR head independently from
implementation. Fix supported findings and rerun affected checks. Verify
required checks and review at the head before merge. After merge, verify
the default-branch SHA, hosted checks, artifact downloads, and Dependabot.
Close the two release work items when their evidence is complete. Catalog
expansion is ongoing backlog.
