---
id: PRD-001
title: Bloody Brilliant Bot Names
status: draft
owner: Project manager
---

# PRD-001 — Bloody Brilliant Bot Names

## Intent

Give people naming a bot three punchy names worth considering from one short description of what the bot does and how it works. A single run should produce relevant choices with different styles, whether it starts in a terminal or on the web.

The first release covers the CLI, a static browser page, and a starter catalog. Accounts, name history, and external services are outside scope. Grow the catalog toward 8–12 good names per common task category over time. Track thin categories as backlog.

## Principles

- **P-001 — One generator.** Both interfaces call the same Blood generation logic and bundled catalog. Compile the browser build to WebAssembly and use lightweight HTML and CSS.
- **P-002 — Job fit first.** Match candidates by what the bot does. Rank relevant candidates separately using cues from how the bot works. A mood cue can influence the name's tone while the job still determines which names fit.

## Functional requirements

| ID | Requirement and acceptance criteria | Planned verification |
| --- | --- | --- |
| FR-001 | Accept a short description covering the bot's job and how it works. Return exactly three nonempty names in one run, one per theme. Each name is distinct after case and whitespace normalization. Blank input or a description without a job cue produces a clear correction prompt. The CLI exits unsuccessfully and the browser keeps the form usable. | Run the same valid and blank examples through both interfaces. Check count, order, distinctness, and error behavior. |
| FR-002 | Prefer curated candidates from matching task pools. A name can belong to multiple categories, and a description can match multiple categories. Changing only a tone cue can change ranking among job-relevant names. Use an algorithmic fallback for a theme when it has no eligible curated match, including when deduplication exhausts its pool. Ground fallback names in a word that describes the job or its subject. Ignore standalone style cues and words that describe the audience when a clear job cue is present. | Test overlapping tasks, multi-category entries, contrasting tone cues for the same job, duplicate candidates, and unfamiliar jobs with a leading style cue or trailing audience. A mood-only description must prompt for a task in both interfaces. |
| FR-003 | Deliver the three themes below. Keep names short enough to scan and say aloud, with a recognizable link to the job. Seed the catalog around restores, expenses, databases, scheduling, linting, dependency updates, patching, and caching. | Read sample sets for starter jobs and an unfamiliar job. Verify that each name fits its theme and a reader can explain its connection to the task. |
| FR-004 | The CLI and browser enforce the same input and output behavior using one generator. The browser presents a labeled input and a generate action. Loading, readiness, errors, retry, and updated results after successive submissions are perceivable with a keyboard and screen reader. | Exercise both builds with the same representative descriptions. Verify shared behavior and complete a keyboard-only browser run. Use a screen reader where available and record any coverage gap. Check corrected input and recovery after either a JavaScript dependency or WebAssembly asset fails. |

### Themes

- **Pun Intended** is the anchor. Blend a job term with a recognizable name or phrase, as in Restorey McFly, Cash Gordon, SQL Seagal, Cron Swanson, and Lint Eastwood.
- **Mythical beasts** pair a creature suited to the job with an independently chosen mood. Use beasts only, as in Sleepy Phoenix for restores or Hangry Griffin for a guard bot.
- **Job and animal wordplay** makes a compact pun or pairing, as in Deptuna, Patch Panther, and Cache Cow.

For “restores backups overnight and takes its time,” a candidate set might be Restorey McFly, Sleepy Phoenix, and Restore Stork. For a bot that reconciles overlapping rehearsal bookings, a missing curated match must still yield three theme-appropriate options tied to the description.

## Non-functional requirements

| ID and concern | Target and planned verification |
| --- | --- |
| NFR-001 Performance | Measure CLI response time, browser startup and generation time, and total static asset size on the first working build. Use those measurements to assess whether the one-shot interaction feels immediate. A numeric budget is open pending the baseline. |
| NFR-002 Availability | The CLI runs with networking disabled. The browser runs after loading its local static assets with external network access blocked. Inspect browser requests and run both flows offline. |
| NFR-003 Resiliency | A corrected CLI invocation succeeds after invalid input. The browser accepts corrected input without reload. The page shows an actionable error when a JavaScript dependency or WebAssembly module cannot load. Reload restores the form once the asset is available. Verify both failure paths and the readiness announcement after recovery in a local browser. |
| NFR-004 Observability | The caller can distinguish invalid input from a generator or asset-load error using local error output. Verify visible errors in the browser and stderr with a failing CLI exit where applicable. |
| NFR-005 Maintainability | Add or retag a curated entry in one place and exercise it through both builds. Keep local build and usage instructions short enough for one quickstart. |
| NFR-006 Security | Keep descriptions on the device. Do not send them to a service, persist them as history, or interpret description-derived output as HTML. Verify browser requests and storage, and pass markup-like input through both interfaces. |

## Build delivery

- **NFR-007** — GitHub Actions runs tests and builds the CLI and static web bundle on pull requests and on the default branch. Publish the Linux CLI and static web archives together in one commit-scoped artifact, only from successful default-branch builds. Verify hosted PR and merged runs, then download the merged artifact and smoke-test both archives. PR checks use a read-only workflow token and verified tool downloads. Deploy the checked static web build to GitHub Pages after the default-branch checks pass. Build, checksum, and smoke-test the Apple Silicon CLI on native macOS. Publish the checked archive and checksum together through GitHub Releases. The initial macOS release targets Apple Silicon on macOS 15 or later.
- **NFR-008** — Configure Dependabot for GitHub Actions and any other supported ecosystems in use. Verify that GitHub recognizes the configuration on the default branch. Document updates for tool versions outside its coverage.
- **NFR-009** — Define functional cases from the interface contracts before implementation. Run planned cases for pending behavior visibly as progression tests. Report expected failures without making them merge blockers while the behavior is pending. Move each passing case into blocking regression coverage as its behavior lands. Existing regressions, CI infrastructure failures, and required acceptance checks remain blocking.

## Delivery and open questions

1. Use the [architecture](ARCHITECTURE.md) to verify native and browser builds of the shared Blood generator. The prototype establishes basic compiler feasibility. The application still needs end-to-end verification.
2. Implement and check the shared generator, starter catalog, and CLI against FR-001 through FR-003.
3. Wire the browser to the same generator. Check FR-004 and the offline, failure, and input-handling criteria against both builds. Walk a representative user through a first naming run and record whether at least one result is worth considering.

The engineer owns build and runtime evidence. The project manager owns the starter coverage and naming-quality check. One name per theme and the starter category list are draft defaults.
