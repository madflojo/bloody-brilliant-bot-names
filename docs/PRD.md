---
id: PRD-001
title: Bloody Brilliant Bot Names
status: draft
owner: Project manager
---

# PRD-001 — Bloody Brilliant Bot Names

## Intent

Help people find a bot name worth saying aloud. Each roll returns five
distinct names. Users can describe a job, choose a Robotics trait, or roll
from a general pool, depending on the theme. The CLI and browser share the
same naming rules, and generation runs on-device.

## Principles

- **P-001 — One generator.** The CLI and WebAssembly browser build share
  the Blood generator and its theme catalogs.
- **P-002 — Clear job fit.** A general name can stand alone. A name
  offered for a job cue should make its connection clear on first read.

Use the [project principles](PRINCIPLES.md) when judging names, themes,
and generator changes.

## Functional requirements

| ID | Requirement and acceptance criteria | Planned verification |
| --- | --- | --- |
| FR-001 | For TechBro Rap, accept one UTF-8 job word up to 64 bytes before trimming. Ignore surrounding whitespace and case. Accept Unicode letters and optional digits 0–9 with at least one letter. Reject blank, malformed, numeric-only, multiword, punctuation-containing, and overlength inputs with a correction. Return five nonempty, distinct names after case and whitespace normalization. | Exercise both built interfaces with valid words, accented letters, and rejected inputs around the byte limit. Verify the CLI's exit status and browser correction path. |
| FR-002 | For TechBro Rap, include at least one curated and one generated name for a job with curated entries. The fifth name can be a distinct, vetted sound-alike for the exact job word. Words absent from both catalogs return five generated names tied to the input. | Exercise curated, sound-alike, and unfamiliar jobs. Check uniqueness, source mix, and order at the CLI and WebAssembly boundaries. |
| FR-003 | Make TechBro Rap sets sound like stage names. Names should be easy to say and use alliteration or wordplay where natural. Start with strong choices such as Diff Daddy, Prod by Dre, Queue-Tip, Cache Money, and Task Malone. | Read sample sets aloud and inspect familiar and unfamiliar cues for role fit and phrasing. |
| FR-004 | Rerunning the CLI draws another set. The browser labels the job or trait control where the theme has one, provides generate and reroll actions, and identifies the submitted choice in the results. Reroll keeps that choice and changes the set when an alternative exists. Failed input clears stale results and can be corrected without reload. | Verify keyboard submission, reroll after editing the field, distinct result announcements, invalid-input recovery, and offline operation at the Pages project path. |
| FR-005 | Make each [active catalog](../data/techbro-names.json) entry reachable for its exact normalized cue. | Check active entries with seeded WebAssembly rolls and exercise retained names through offline browser rerolls. Smoke-test reviewed names through the native CLI. |
| FR-006 | For TechBro Rap, search or browse active job cues in the browser, including approved keyword matches. A supported exact cue can roll directly. An unmatched valid word requires **Roll anyway**. | Exercise suggestions, exact input, fallback, and reroll offline by keyboard. |
| FR-007 | In Robotics, let the user pick a trait or choose Surprise me. Each result pairs a trait with a robotics surname. The browser starts with five distinct, locally seeded Surprise names as soon as the generator is ready. Each Robotics reroll yields at least three names absent from the previous roll. | Verify the initial browser roll, trait selection, ordered native and Wasm output for equal inputs, and reroll freshness across both seed classes and counter wrap. |
| FR-008 | In Food & Beverage and Polite Monsters & Cryptids, accept an optional job cue. Validate UTF-8 and enforce the 64-byte limit before trimming any input. Nonblank cues follow FR-001’s one-word rule. A blank cue rolls from the general pool, a supported cue rolls from its own pool, and an unknown valid cue rolls from the general pool with an explanation. Each general pool has at least 100 distinct reviewed names, and each supported job cue has at least ten. | Check blank, matched, unsupported, and invalid inputs across CLI and browser. Check pool sizes, name reachability, and reroll behavior offline. |
| FR-009 | Let users copy each name by keyboard. Announce success and offer manual selection if clipboard access fails. Clear copy feedback when the roll is replaced or cleared. | Paste and compare an exact Unicode name offline. Exercise denied access, keyboard selection, and a delayed copy across a roll change. |
| FR-010 | Publish one reviewed job vocabulary for browser, CLI, and SDK. List canonical jobs, accepted aliases with theme support, and search hints. Each theme declares which jobs it supports. Reject unsupported explicit catalog choices and preserve existing free-text behavior. | Compare the three catalog surfaces. Check a shared job, alias, hint, unsupported selection, a cue-free theme, and offline keyboard filtering. |
| FR-011 | Offer an explicit Surprise roll for each theme across browser, CLI, and SDK. TechBro uses and discloses a canonical supported job. The other themes use their existing default draws. Browser Reroll keeps the accepted effective input. | Compare seeded draws across interfaces, verify five unique names, and check keyboard operation offline and recovery with mixed cached assets. |
| FR-012 | Running the CLI with no arguments returns five Robotics Surprise names, matching the browser's landing theme. Existing job, theme and discovery commands remain available. | Run the bare CLI with and without suffixes, check Robotics names and five-line stdout, and verify help and invalid invocations. |
| FR-013 | Offer an unchecked suffix option for ordinary and Surprise rolls in all themes. Append a hyphen and 12 lowercase Crockford base32 characters using 60 independent random bits for each name. Preserve base name bytes and existing entropy use when off. A failed suffix draw publishes no names for that roll. Reroll remembers the option and draws fresh suffixes. | Compare fixed entropy across native CLI, SDK, Wasm and browser. Check invalid input, failed draws, Unicode copy, legacy defaults and cached asset compatibility. |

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

- **NFR-007** — GitHub Actions runs tests and builds the CLI and static web bundle on pull requests and on the default branch. Publish the Linux CLI and static web archives together in one commit-scoped artifact, only from successful default-branch builds. Verify hosted PR and merged runs, then download the merged artifact and smoke-test both archives. PR checks use a read-only workflow token and verified tool downloads. Deploy the checked static web build to GitHub Pages after the default-branch checks pass. Build, checksum, and smoke-test the Apple Silicon CLI on native macOS. For a versioned CLI release, publish the checked archive and checksum together through GitHub Releases. The initial macOS release targets Apple Silicon on macOS 15 or later.
- **NFR-008** — Configure Dependabot for GitHub Actions and any other supported ecosystems in use. Verify that GitHub recognizes the configuration on the default branch. Document updates for tool versions outside its coverage.
- **NFR-009** — Define functional cases from the interface contracts before implementation. Run planned cases for pending behavior visibly as progression tests. Report expected failures without making them merge blockers while the behavior is pending. Move each passing case into blocking regression coverage as its behavior lands. Existing regressions, CI infrastructure failures, and required acceptance checks remain blocking.

## Delivery

Use the [delivery process](DELIVERY.md#from-idea-to-verified-delivery) for new ideas and feedback. Verify the CLI and web builds against the [architecture](ARCHITECTURE.md).
Run the resulting browser bundle at its Pages project path. Keep catalog
expansion separate from the acceptance criteria for the new interaction.
