# Blood SDK

`botnames` returns five names in order for TechBro Rap, Robotics,
Food & Beverage, Cryptids, and Resource. Generation runs locally. The examples
in the first section use **v0.4.0**. The [configured generator](#configured-generator-unreleased)
has its own development pin.

[Examples](#add-the-dependency) · [Types and errors](#types-and-errors) ·
[Functions](#functions) · [Seeded functions and adapter contracts](#seeded-functions-and-adapter-contracts) ·
[Unreleased API](#configured-generator-unreleased)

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
            rev: "a9dd2381e238523daa4122eac53bfb9153d6c2ff"
        }
        caps: [.Random]
    }]
}
```

For an existing app, add the `Dep { … }` entry to `deps` and include
`.Random` in the app's capabilities. The SDK receives only `.Random`.
Declare `.Stdio` in the app to print the result.
Blood makes the `botnames` namespace available through the manifest.

## Generate five names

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

## Generate general Food names

To generate names from the general Food & Beverage pool, replace the call to
`botnames.techbro_names("lint")?` with `botnames.default_names()?`.
See [Find job cues](https://madflojo.github.io/bloody-brilliant-bot-names/index.md#find-job-cues) for browser discovery and
the machine-readable catalogs.

## Discover job cues and use Surprise

The v0.4.0 revision in the quickstart includes these SDK functions.
If you update an existing app's pin, run `blood pkg lock` again.

`botnames.cue_catalog()` returns the versioned catalog as JSON text and
needs no capability. Its `themes`
object lists the canonical jobs each theme supports. The `jobs` entries
include aliases with their supported themes and search hints. Robotics
traits have a separate vocabulary. Use `botnames.catalog_job(theme, input)`
to resolve a normalized job or alias, with an empty string for unsupported input.

Inside a `std.sys.Random` provider, call `botnames.surprise_names("techbro")?`.
The returned `SurpriseRoll` contains five names and the canonical `cue`
used to generate them. Pass `robotics`, `food`, `cryptids`, or `resource` for
that theme's default draw, which leaves `cue` empty. An unknown theme
returns `botnames.InvalidTheme` before requesting randomness. Use
`botnames.generate_surprise(theme, seed, roll)` for repeatable draws without
a randomness provider.

## Add random suffixes

The v0.4.0 revision in this guide includes `botnames.NameOptions` and
`botnames.with_name_options`.

Pass the names from any successful generation call to `botnames.with_name_options(names,
botnames.NameOptions { suffix: true })?` inside a `std.sys.Random` provider.
This also works with the `names` field of a Surprise result. The option
appends a hyphen and 12 lowercase Crockford base32 characters drawn
independently for each name. With `suffix: false`, the function returns the
original names without requesting additional entropy. A randomness error
returns `std.os.Errno` before returning any decorated names.

Check the destination's length and normalization rules. When uniqueness
is required, use atomic reservation and retry on a conflict.

## Recover from invalid job input

Pass one job word with Unicode letters and optional ASCII digits. The SDK
checks the 64-byte UTF-8 limit before trimming surrounding whitespace and
folding case. A valid unfamiliar job generates fallback names. Blank,
numeric-only, multiword, punctuated, and overlong input returns
`botnames.InvalidJob` before requesting randomness. Both calls propagate
`std.os.Errno` if the Random provider fails.

To try the recovery example, replace `src/main.blood` with this entry point.
This example deliberately supplies an invalid job to demonstrate recovery.
It retries with `diagnose`, a supported TechBro cue, and propagates other
failures.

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


## Package reference · v0.4.0

The package namespace is `botnames`. Randomized functions require
`std.sys.Random` and may return `std.os.Errno` if the provider fails. Pure
functions need no provider. The SDK returns data to the caller. Request
`.Stdio` in the consuming app only if it needs to print. See the
[versioned package manifest][package-source] for the dependency capability grant.

### Types and errors

| Symbol | Fields or meaning |
| --- | --- |
| [`InvalidJob`][names-source] | Empty error struct for invalid input to `techbro_names`. |
| [`InvalidTheme`][surprise-source] | Empty error struct for an unrecognized theme ID. Valid IDs are `techbro`, `robotics`, `food`, `cryptids`, and `resource`. |
| [`SurpriseRoll`][surprise-source] | `cue: str` is the selected canonical TechBro job or an empty string for a cue-free draw. `names: Vec<str>` contains five names in order. |
| [`NameOptions`][options-source] | `suffix: bool` opts into random suffixes. |
| [`FoodRoll`][food-source], [`CryptidsRoll`][cryptid-source] | `names: str` contains LF-delimited names. `fell_back: bool` is true for a valid unknown job that used the general pool. Invalid input gives an empty string and false. |

### Functions

| Signature | Result and errors |
| --- | --- |
| [`default_names() -> Vec<str>`][names-source] | Five general Food names. Requires Random and propagates `Errno`. |
| [`techbro_names(job: str) -> Vec<str>`][names-source] | Five TechBro names. A valid unfamiliar word uses generated alternatives. Requires Random and fails with `InvalidJob` or `Errno`. |
| [`surprise_names(theme: str) -> SurpriseRoll`][surprise-source] | Theme-specific Surprise. Requires Random and fails with `InvalidTheme` or `Errno`. |
| [`cue_catalog() -> str`][catalog-source] | Pure. JSON catalog of canonical jobs, aliases, search hints and theme support. |
| [`catalog_job(theme: str, input: [u8]) -> str`][surprise-source] | Pure. Canonical job for an explicit catalog selection, or an empty string for unknown or unsupported input. |
| [`with_name_options(move names: Vec<str>, options: NameOptions) -> Vec<str>`][options-source] | Requires Random. With suffixes enabled, appends 12 lowercase Crockford base32 characters after a hyphen. With suffixes disabled, returns the original names without drawing entropy. Propagates `Errno` before returning any decorated names. |

### Seeded functions and adapter contracts

These functions take a caller-supplied `u32` seed and `roll` counter. They need
no Random provider. The string-based functions return five LF-delimited names
on success. Reuse both values to reproduce the same result.

| Signature | Result |
| --- | --- |
| [`generate(input: [u8], seed: u32, roll: u32) -> str`][generator-source] | TechBro. Invalid input returns an empty string. |
| [`generate_robotics(input: [u8], seed: u32, roll: u32) -> str`][robotics-source] | A named Robotics trait or `surprise`. Invalid input returns an empty string. |
| [`generate_food(input: [u8], seed: u32, roll: u32) -> FoodRoll`][food-source] | Optional Food job. Blank input uses the general pool. |
| [`generate_food_style(style: u32, seed: u32, roll: u32) -> str`][food-source] | General Food style. Use 1 for Simple or 2 for Puns. Other values return an empty string. |
| [`generate_cryptids(input: [u8], seed: u32, roll: u32) -> CryptidsRoll`][cryptid-source] | Optional Cryptids job. Blank input uses the general pool. |
| [`generate_resource(seed: u32, roll: u32) -> str`][resource-source] | Resource identifiers. |
| [`generate_surprise(theme: str, seed: u32, roll: u32) -> SurpriseRoll`][surprise-source] | Repeatable Surprise. Fails with `InvalidTheme`. |
| [`surprise_job(seed: u32) -> str`][surprise-source] | Canonical TechBro job selected for the seed. |

The adapters also expose [`normalized_job(input: [u8]) -> str`][generator-source]
for normalized input (empty on blank or invalid input),
[`robotics_trait_options(separator: str) -> str`][robotics-source] for the
lowercase preset labels, [`known_theme(theme: str) -> bool`][surprise-source]
for exact theme IDs, and [`suffix_from_bytes(bytes: [u8]) -> str`][options-source]
for encoding the first 60 bits of eight bytes (empty for other lengths).
`INPUT_LIMIT` is 64 bytes, `OUTPUT_LIMIT` is the 1,024-byte base-name output
limit, and `SUFFIX_ENTROPY_BYTES` is eight bytes per suffix draw.
`CUE_CATALOG_REVISION` identifies matching catalog and generator builds.

## Configured generator · Unreleased

Use Blood 0.0.26 with the [development revision][configured-source]
`8c19167a462fce22332677898886aa99d1ae06dd`. Replace the quickstart
manifest's `rev` with this value and run `blood pkg lock` again. The
development pin becomes reachable when this change is published. v0.4.0
continues to use the functions in the package reference above.

Configure a theme once, then pass only the input for each name set. To switch
themes, `with_theme` returns a new generator with the same suffix setting.
The original remains usable. Use `Generator.new` again to change the
suffix setting.

| Symbol | Contract |
| --- | --- |
| [`Theme`][configured-source] | Enum with `.TechBro`, `.Robotics`, `.Food`, `.Cryptids`, and `.Resource`. |
| [`Generator`][configured-source] | A reusable configuration with private fields. Its methods draw independently. |
| [`Generator.new(theme: Theme, options: NameOptions) -> Generator`][configured-source] | Pure constructor. Both suffix settings work with every theme. |
| [`generator.with_theme(theme: Theme) -> Generator`][configured-source] | Pure. Returns a generator for the new theme with the same options. |
| [`generator.generate(input: str) -> Vec<str>`][configured-source] | Requires Random. Returns five names. Fails with `InvalidGeneratorInput` before drawing if input is invalid, or propagates `Errno` on a failed draw. |
| [`generator.surprise() -> SurpriseRoll`][configured-source] | Requires Random. Returns the selected TechBro cue where applicable and five names with the configured options. Propagates `Errno`. |
| [`InvalidGeneratorInput`][configured-source] | Empty error struct for input rejected by the configured theme. |

| Theme | Input to `generate` |
| --- | --- |
| TechBro | One job word. A valid unfamiliar word produces generated names. |
| Robotics | An existing trait such as `sleepy`, or `surprise`. |
| Food and Cryptids | An optional job word. Omit it with `""`. A valid unfamiliar job draws from the general pool. |
| Resource | Pass `""` to generate without a cue. |

The configured Food generator uses the existing mixed pool for general names.
Use the seeded `generate_food_style` function for Simple or Puns.

Replace `src/main.blood` in the quickstart with this example. It prints
five TechBro names and checks a suffixed Robotics Surprise.

```blood
namespace demo

pub fn main() -> u8 needs { std.sys.Random, std.sys.Stdio }
    fails { botnames.InvalidGeneratorInput, std.os.Errno, std.sys.IoError } {
    let generator = botnames.Generator.new(.TechBro, botnames.NameOptions { suffix: true })
    for name in generator.generate("lint")? {
        std.sys.Stdio.write_out("$name\n")?
    }
    let robotics = generator.with_theme(.Robotics).surprise()?
    assert robotics.cue.is_empty() && robotics.names.len() == 5
    0
}
```

[package-source]: https://github.com/madflojo/bloody-brilliant-bot-names/blob/v0.4.0/package.blood
[names-source]: https://github.com/madflojo/bloody-brilliant-bot-names/blob/v0.4.0/src/default_names.blood
[surprise-source]: https://github.com/madflojo/bloody-brilliant-bot-names/blob/v0.4.0/src/surprise.blood
[options-source]: https://github.com/madflojo/bloody-brilliant-bot-names/blob/v0.4.0/src/name_options.blood
[catalog-source]: https://github.com/madflojo/bloody-brilliant-bot-names/blob/v0.4.0/src/job_catalog.blood
[generator-source]: https://github.com/madflojo/bloody-brilliant-bot-names/blob/v0.4.0/src/generator.blood
[robotics-source]: https://github.com/madflojo/bloody-brilliant-bot-names/blob/v0.4.0/src/themes/robotics.blood
[food-source]: https://github.com/madflojo/bloody-brilliant-bot-names/blob/v0.4.0/src/themes/food.blood
[cryptid-source]: https://github.com/madflojo/bloody-brilliant-bot-names/blob/v0.4.0/src/themes/cryptids.blood
[resource-source]: https://github.com/madflojo/bloody-brilliant-bot-names/blob/v0.4.0/src/themes/resource.blood
[configured-source]: https://github.com/madflojo/bloody-brilliant-bot-names/blob/8c19167a462fce22332677898886aa99d1ae06dd/src/configured_generator.blood
