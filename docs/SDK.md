# Blood SDK

Call the SDK from your Blood app to roll five distinct names from the
general Food & Beverage pool.

```blood
let names = botnames.default_names()?
```

The call returns a `Vec<str>`. One run of the demo printed these names.

```text
Chive Talker
Provolone in a Crowd
The Soupervisor
Approve the Stroopwafel
Crumb As You Are
```

Rolls use local randomness. Names may repeat across rolls. If the system
cannot provide randomness, the call returns a `std.os.Errno` failure.

## Add the dependency

Build your app with [Blood 0.0.25](https://github.com/anomalyco/blood/releases/tag/v0.0.25).
For an existing app, add the `Dep { … }` entry below to the `deps` list in
your `package.blood` and include `.Random` in the app's `caps` list. Blood
makes the `botnames` namespace available through the manifest, so your source
can call `botnames.default_names()?` directly. The calling function declares
`needs { std.sys.Random }` and handles or propagates the error.

For a standalone demo, save the full manifest as `package.blood` in a new
directory. It pins the SDK revision. The demo also needs `.Stdio` to print
the names.

```text
Package {
    name: "demo"
    entry: "demo.main"
    caps: [.Random, .Stdio]
    deps: [Dep {
        name: "botnames"
        source: .Git {
            url: "https://github.com/madflojo/bloody-brilliant-bot-names.git"
            rev: "d1859d87e68b4f09b88d9edd2a627936951e8009"
        }
        caps: [.Random]
    }]
}
```

## Make a roll

For the standalone demo, create a `src` directory and save this entry point
at `src/main.blood`.

```blood
namespace demo

pub fn main() -> u8 needs { std.sys.Random, std.sys.Stdio } fails { std.os.Errno, std.sys.IoError } {
    for name in botnames.default_names()? {
        std.sys.Stdio.write_out("$name\n")?
    }
    0
}
```

After adding the dependency to your app or to the demo, fetch and lock the
pinned revision while online.

```sh
blood pkg lock
```

Then build and run the demo offline.

```sh
BLOOD_OFFLINE=1 blood build -o ./demo
./demo
```

## Choose a theme

Use the [browser generator](https://madflojo.github.io/bloody-brilliant-bot-names/)
or the [installed CLI](https://madflojo.github.io/bloody-brilliant-bot-names/index.md#pick-a-theme)
to choose a theme, style, or job cue. The SDK call uses the general Food &
Beverage pool.

| To generate | Run |
| --- | --- |
| TechBro Rap names for code review | `botnames diff` |
| Food puns | `botnames --theme food --style puns` |
| Sleepy Robotics names | `botnames --theme robotics sleepy` |
| Cryptids for triage | `botnames --theme cryptids triage` |
| Resource names | `botnames --theme resource` |
