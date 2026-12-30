# Blood SDK

Use `botnames.default_names()?` for a general Food & Beverage roll, or
`botnames.techbro_names("diff")?` for TechBro Rap names for a job. Both
calls return five distinct names in roll order as a `Vec<str>`. Each roll
uses local randomness, so names may repeat across calls.

## Add the dependency

Build your app with [Blood 0.0.25](https://github.com/anomalyco/blood/releases/tag/v0.0.25).
Save this manifest as `package.blood` in a new directory. It pins the SDK
revision used by both examples.

```text
Package {
    name: "demo"
    entry: "demo.main"
    caps: [.Random, .Stdio]
    deps: [Dep {
        name: "botnames"
        source: .Git {
            url: "https://github.com/madflojo/bloody-brilliant-bot-names.git"
            rev: "5ec62da9a1fbe972d6e0a23a938cfe51c7f0c408"
        }
        caps: [.Random]
    }]
}
```

For an existing app, add the `Dep { … }` entry to `deps` and include
`.Random` in the app's capabilities. The SDK receives only `.Random`.
The examples also declare `.Stdio` in the app to print their results.
Blood makes the `botnames` namespace available through the manifest.

## Roll general Food names

Create `src/main.blood` for the demo.

```blood
namespace demo

pub fn main() -> u8 needs { std.sys.Random, std.sys.Stdio } fails { std.os.Errno, std.sys.IoError } {
    for name in botnames.default_names()? {
        std.sys.Stdio.write_out("$name\n")?
    }
    0
}
```

## Roll TechBro names and recover from an invalid job

Pass one job word with Unicode letters and optional ASCII digits. The SDK
checks the 64-byte UTF-8 limit before trimming surrounding whitespace and
folding case. A valid unfamiliar job generates fallback names. Blank,
numeric-only, multiword, punctuated, and overlong input returns
`botnames.InvalidJob` before requesting randomness. Both calls propagate
`std.os.Errno` if the Random provider fails.

To try the recovery example, replace `src/main.blood` with this entry point.
It catches the invalid job, retries with `diff`, and propagates other failures.

```blood
namespace demo

pub fn main() -> u8 needs { std.sys.Random, std.sys.Stdio } fails { botnames.InvalidJob, std.os.Errno, std.sys.IoError } {
    let names = try { botnames.techbro_names("code review")? } catch {
        botnames.InvalidJob {} => {
            std.sys.Stdio.eprintln("Use one job word. Retrying with diff.")
            botnames.techbro_names("diff")?
        }
        _ => ?
    }
    for name in names {
        std.sys.Stdio.write_out("$name\n")?
    }
    0
}
```

## Fetch once and run offline

On a fresh checkout, fetch and lock the pinned dependency while online.

```sh
blood pkg lock
```

Once the dependency is cached, verify the lock offline.

```sh
blood pkg lock --offline
```

Build and run either example from the local cache.

```sh
BLOOD_OFFLINE=1 blood build -o ./demo && ./demo
```

Use the [browser generator](https://madflojo.github.io/bloody-brilliant-bot-names/)
or the [installed CLI](https://madflojo.github.io/bloody-brilliant-bot-names/index.md#pick-a-theme)
to roll other themes or choose a Food style.

| To generate | Run |
| --- | --- |
| TechBro Rap names for code review | `botnames diff` |
| Food puns | `botnames --theme food --style puns` |
| Sleepy Robotics names | `botnames --theme robotics sleepy` |
| Cryptids for triage | `botnames --theme cryptids triage` |
| Resource names | `botnames --theme resource` |
