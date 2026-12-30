# Working in this repository

The native CLI and the static browser app share one offline Blood generator.

## Find the right place

| Area | Start here |
| --- | --- |
| Shared selector and themes | [`src/generator.blood`](src/generator.blood) and [`src/themes/`](src/themes/) |
| Native CLI | [`app/src/main.blood`](app/src/main.blood) |
| Browser | [`app/src/wasm.blood`](app/src/wasm.blood), [`web/generator.mjs`](web/generator.mjs), and [`web/app.mjs`](web/app.mjs) |
| Reviewed names and generated output | [`data/`](data/) and the [catalog commands](README.md#job-cues-and-reviewed-names) |
| Builds and delivery | [`Makefile`](Makefile) and the [GitHub Actions workflow](.github/workflows/build.yml) |

The [PRD](docs/PRD.md) owns product requirements. The
[architecture guide](docs/ARCHITECTURE.md) owns interface contracts.
The [project principles](docs/PRINCIPLES.md) guide catalog changes, and
the [delivery guide](docs/DELIVERY.md) describes how to take a change through
review and verification.

## Make a change

- Start with the [tech stack](README.md#tech-stack) and prefer Blood where it
  fits. When adopting a language, framework, service, runtime dependency, or
  shared build or verification tool, explain the need and ongoing maintenance
  cost in the PR. Update the stack inventory in the same change.
- Start a focused branch from `main`. Agree on observable behavior, errors, and
  compatibility before changing a contract. Add a failing check for new or
  repaired behavior at the affected boundary, then rerun it after the fix.
- Edit catalog source data and regenerate its projections with the documented
  Make target. Keep selector rules in Blood so both built targets share them.
- Get independent review of material contract changes before implementation and
  review the proposed revision against [`REVIEW.md`](REVIEW.md).

## Verify and submit

Follow [Build from source](README.md#build-from-source) for the pinned
toolchain and browser setup. Choose checks based on what changed.

| Command | Evidence |
| --- | --- |
| `make check` | Catalog projections, Blood checks, and lint |
| `make tests` | Native and Wasm builds, Blood unit tests, and Node regression tests |
| `make verify-selector` | Finite selector model and built CLI/Wasm checks |
| `make browser-tests` | Browser behavior against the built site |

Use Conventional Commits such as `docs: explain contributor checks`. In the
PR description, state the goal, what changes for users, and which contracts or
catalogs are affected. Include validation commands and results and identify any
checks you could not run. Report local checks separately from hosted CI, live
Pages, or downloaded artifact checks.

Identify each required check still outstanding. It keeps the merge checkpoint
open under the [delivery requirements](docs/DELIVERY.md#review-and-acceptance).
