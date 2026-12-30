# Blood SDK

`botnames.default_names()` returns five distinct names from the general
Food & Beverage pool as a `Vec<str>`. The library picks the names using local
randomness. A roll may share names with earlier rolls. If the system cannot
provide randomness, the call returns a `std.os.Errno` failure.

Build your app with [Blood 0.0.25](https://github.com/anomalyco/blood/releases/tag/v0.0.25).
Save this manifest as `package.blood` in a new directory. It pins the SDK
revision tested with this example. The app declares `.Stdio` to print names.
The SDK dependency receives only `.Random`.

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

Save the entry point at `src/main.blood`.

```blood
namespace demo

pub fn main() -> u8 needs { std.sys.Random, std.sys.Stdio } fails { std.os.Errno, std.sys.IoError } {
    for name in botnames.default_names()? {
        std.sys.Stdio.write_out("$name\n")?
    }
    0
}
```

Run `blood pkg lock` once to fetch and pin the dependency. Then build and
run the example offline.

```sh
blood pkg lock --offline
BLOOD_OFFLINE=1 blood build -o ./demo
./demo
```
