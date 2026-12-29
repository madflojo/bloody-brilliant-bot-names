---
id: PRD-001
title: Bloody Brilliant Bot Names
status: draft
owner: Project manager
---

# PRD-001 — Bloody Brilliant Bot Names

## Intent

Help people name a bot from one word that describes its job. Each roll
returns five TechBro Rap stage names worth saying aloud. Keep the CLI, the
static browser page, and the curated catalog on-device.

## Principles

- **P-001 — One generator.** The CLI and WebAssembly browser build share
  one Blood selector, catalog, and set of generated patterns.
- **P-002 — Job fit first.** Use curated wordplay where it fits and keep
  generated names recognizably tied to the job. Favor distinct shapes and
  strong names over exhaustive catalog coverage.

## Functional requirements

| ID | Requirement and acceptance criteria | Planned verification |
| --- | --- | --- |
| FR-001 | Accept one UTF-8 job word up to 64 bytes before trimming. Ignore surrounding whitespace and case. Accept Unicode letters and optional digits 0–9 with at least one letter. Reject blank, malformed, numeric-only, multiword, punctuation-containing, and overlength inputs with a correction. Return five nonempty, distinct names after case and whitespace normalization. | Exercise both built interfaces with valid words, accented letters, and rejected inputs around the byte limit. Verify the CLI's exit status and browser correction path. |
| FR-002 | Include at least one curated and one generated name for a job with curated entries. The fifth name can be a distinct, vetted sound-alike for the exact job word. Words absent from both catalogs return five generated names tied to the input. | Exercise curated, sound-alike, and unfamiliar jobs. Check uniqueness, source mix, and order at the CLI and WebAssembly boundaries. |
| FR-003 | Make each set TechBro Rap stage names. Names should be easy to say and use alliteration or wordplay where natural. Start with strong choices such as Diff Daddy, Prod by Dre, Queue-Tip, Cache Money, and Task Malone. | Read sample sets aloud and inspect familiar and unfamiliar cues for role fit and phrasing. |
| FR-004 | Rerunning the CLI draws another set. The browser has labeled job-word input, generate and reroll actions, and identifies the word in the results. Reroll keeps the last validated word and changes the set when an alternative exists. Failed input clears stale results and can be corrected without reload. | Verify keyboard submission, reroll after editing the field, distinct result announcements, invalid-input recovery, and offline operation at the Pages project path. |
| FR-005 | Make each [active catalog](../data/techbro-names.json) entry reachable for its exact normalized cue. | Check active entries with seeded WebAssembly rolls and exercise retained names through offline browser rerolls. Smoke-test reviewed names through the native CLI. |
| FR-006 | Search or browse active job cues in the browser, including approved keyword matches. A supported exact cue can roll directly. An unmatched valid word requires **Roll anyway**. | Exercise suggestions, exact input, fallback, and reroll offline by keyboard. |

## Non-functional requirements

| ID and concern | Target and planned verification |
| --- | --- |
| NFR-001 Performance | Measure CLI response time, browser startup and generation time, and total static asset size on the first working build. Use those measurements to assess whether the one-shot interaction feels immediate. A numeric budget is open pending the baseline. |
| NFR-002 Availability | The CLI runs with networking disabled. The browser runs after loading its local static assets with external network access blocked. Inspect browser requests and run both flows offline. |
| NFR-003 Resiliency | A corrected CLI invocation succeeds after invalid input. The browser accepts corrected input without reload. The page shows an actionable error when a JavaScript dependency or WebAssembly module cannot load. Reload restores the form once the asset is available. Verify both failure paths and the readiness announcement after recovery in a local browser. |
| NFR-004 Observability | The caller can distinguish invalid input from a generator or asset-load error using local error output. Verify visible errors in the browser and stderr with a failing CLI exit where applicable. |
| NFR-005 Maintainability | Add or retag a curated entry in one place and exercise it through both builds. Keep local build and usage instructions short enough for one quickstart. |
| NFR-006 Security | Keep job words on the device. Do not send or persist them, or interpret generated text as HTML. Verify browser requests and storage, and pass markup-like input through both interfaces. |

## Build delivery

- **NFR-007** — GitHub Actions runs tests and builds the CLI and static web bundle on pull requests and on the default branch. Publish the Linux CLI and static web archives together in one commit-scoped artifact, only from successful default-branch builds. Verify hosted PR and merged runs, then download the merged artifact and smoke-test both archives. PR checks use a read-only workflow token and verified tool downloads. Deploy the checked static web build to GitHub Pages after the default-branch checks pass. Build, checksum, and smoke-test the Apple Silicon CLI on native macOS. Publish the checked archive and checksum together through GitHub Releases. The initial macOS release targets Apple Silicon on macOS 15 or later.
- **NFR-008** — Configure Dependabot for GitHub Actions and any other supported ecosystems in use. Verify that GitHub recognizes the configuration on the default branch. Document updates for tool versions outside its coverage.
- **NFR-009** — Define functional cases from the interface contracts before implementation. Run planned cases for pending behavior visibly as progression tests. Report expected failures without making them merge blockers while the behavior is pending. Move each passing case into blocking regression coverage as its behavior lands. Existing regressions, CI infrastructure failures, and required acceptance checks remain blocking.

## Delivery

Verify the CLI and web builds against the [architecture](ARCHITECTURE.md).
Run the resulting browser bundle at its Pages project path. Keep catalog
expansion separate from the acceptance criteria for the new interaction.
