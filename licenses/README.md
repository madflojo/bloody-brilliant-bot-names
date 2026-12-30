# Distribution notices

The files in `blood/` come from the
[Blood v0.0.26 release](https://github.com/anomalyco/blood/releases/tag/v0.0.26).
The three notice files match the upstream tag and the pinned compiler archive
byte for byte.

| File | SHA-256 |
| --- | --- |
| `blood/LICENSE` | `b1fe69afe2f6fe0884efc8936dab69bbdf3a319b3828a965ee1304fbd6a60021` |
| `blood/THIRD-PARTY-NOTICES.md` | `0920dac6e3c806e9d752e8ce3a78fa1b67db77ad0dd921880f85cd349963d9d5` |
| `blood/UNICODE-LICENSE.txt` | `e7a93b009565cfce55919a381437ac4db883e9da2126fa28b91d12732bc53d96` |

When upgrading the Blood pin, verify these files against the new compiler
release and update them, their checksums here, and `blood/VERSION` together.
CI compares the bundled files with the repository copies and the checksum-verified
compiler download.
