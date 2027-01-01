# Blood SDK

Roll five TechBro Rap names for a linting bot from a Blood app. The SDK
returns a `Vec<str>` in roll order and uses local randomness.

## Add the dependency

Build your app with [Blood 0.0.26](https://github.com/anomalyco/blood/releases/tag/v0.0.26).
Save this manifest as `package.blood` in a new directory. It pins the SDK
revision used by this guide.

```text
Package {
    name: "demo"
    entry: "demo.main"
    caps: [.Random, .Stdio]
    deps: [Dep {
        name: "botnames"
        source: .Git {
            url: "https://github.com/madflojo/bloody-brilliant-bot-names.git"
            rev: "91c8a20227af7a9df9d3cafefdd6034c2e8ebd34"
        }
        caps: [.Random]
    }]
}
```

For an existing app, add the `Dep { … }` entry to `deps` and include
`.Random` in the app's capabilities. The SDK receives only `.Random`.
Declare `.Stdio` in the app to print the result.
Blood makes the `botnames` namespace available through the manifest.

## Roll five names

Create `src/main.blood`. The `lint` cue has a reviewed TechBro name pool.

```blood
namespace demo

pub fn main() -> u8 needs { std.sys.Random, std.sys.Stdio }
    fails { botnames.InvalidJob, std.os.Errno, std.sys.IoError } {
    for name in botnames.techbro_names("lint")? {
        std.sys.Stdio.write_out("$name\n")?
    }
    0
}
```

## Fetch once and run offline

From the folder containing `package.blood`, fetch the pinned dependency
while online.

```sh
blood pkg lock
```

Build from the local cache and run the demo.

```sh
BLOOD_OFFLINE=1 blood build -o ./demo
./demo
```

Expect five distinct names, one per line. To verify that the dependency
can be resolved from your cache, run `blood pkg lock --offline`.

## Roll general Food names

To roll from the general Food & Beverage pool, replace the call to
`botnames.techbro_names("lint")?` with `botnames.default_names()?`.
See [Find job cues](https://madflojo.github.io/bloody-brilliant-bot-names/index.md#find-job-cues) for browser discovery and
the machine-readable catalogs.

## Discover jobs and roll a Surprise

The v0.3.0 revision in the quickstart includes these SDK functions.
If you update an existing app's pin, run `blood pkg lock` again.

`botnames.cue_catalog()` returns the versioned catalog as JSON text and
needs no capability. Its `themes`
object lists the canonical jobs each theme supports. The `jobs` entries
include aliases with their supported themes and search hints. Robotics
traits have a separate vocabulary. Use `botnames.catalog_job(theme, input)`
to resolve a normalized job or alias, with an empty string for unsupported input.

Inside a `std.sys.Random` provider, call `botnames.surprise_names("techbro")?`.
The returned `SurpriseRoll` contains five names and the canonical `cue`
used for the roll. Pass `robotics`, `food`, `cryptids`, or `resource` for
that theme's default draw. Those rolls have an empty `cue`. An unknown theme
returns `botnames.InvalidTheme` before requesting randomness. Use
`botnames.generate_surprise(theme, seed, roll)` for repeatable draws without
a randomness provider.

## Add random suffixes

This option is available in the current source after v0.3.0. Use a dependency
revision that includes `botnames.NameOptions` and `botnames.with_name_options`.

Pass the names from any successful roll to `botnames.with_name_options(names,
botnames.NameOptions { suffix: true })?` inside a `std.sys.Random` provider.
This also works with the `names` field of a Surprise result. The option
appends a hyphen and 12 lowercase Crockford base32 characters drawn
independently for each name. With `suffix: false`, the function returns the
original names without requesting additional entropy. A randomness error
returns `std.os.Errno` before returning any decorated names.

Check the destination's length and normalization rules. When uniqueness
is required, use atomic reservation and retry on a conflict.

## Roll TechBro names and recover from an invalid job

Pass one job word with Unicode letters and optional ASCII digits. The SDK
checks the 64-byte UTF-8 limit before trimming surrounding whitespace and
folding case. A valid unfamiliar job generates fallback names. Blank,
numeric-only, multiword, punctuated, and overlong input returns
`botnames.InvalidJob` before requesting randomness. Both calls propagate
`std.os.Errno` if the Random provider fails.

To try the recovery example, replace `src/main.blood` with this entry point.
It catches the invalid job, retries with `diagnose`, and propagates other failures.

```blood
namespace demo

pub fn main() -> u8 needs { std.sys.Random, std.sys.Stdio } fails { botnames.InvalidJob, std.os.Errno, std.sys.IoError } {
    let names = try { botnames.techbro_names("code review")? } catch {
        botnames.InvalidJob {} => {
            std.sys.Stdio.eprintln("Use one job word. Retrying with diagnose.")
            botnames.techbro_names("diagnose")?
        }
        _ => ?
    }
    for name in names {
        std.sys.Stdio.write_out("$name\n")?
    }
    0
}
```

Use the [browser generator](https://madflojo.github.io/bloody-brilliant-bot-names/) or the [CLI theme recipes](https://madflojo.github.io/bloody-brilliant-bot-names/index.md#recipes-by-job)
to try other themes or choose a Food style.
