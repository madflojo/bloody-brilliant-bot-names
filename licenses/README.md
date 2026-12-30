# Distribution notices

The files in `blood/` come from the
[Blood v0.0.25 release](https://github.com/anomalyco/blood/releases/tag/v0.0.25).
The three notice files match the upstream tag and the pinned compiler archive
byte for byte.

| File | SHA-256 |
| --- | --- |
| `blood/LICENSE` | `b1fe69afe2f6fe0884efc8936dab69bbdf3a319b3828a965ee1304fbd6a60021` |
| `blood/THIRD-PARTY-NOTICES.md` | `cd28d853c550438c5d757680e8db4dc43f82980d161c6e20ef9489913110eaab` |
| `blood/UNICODE-LICENSE.txt` | `e7a93b009565cfce55919a381437ac4db883e9da2126fa28b91d12732bc53d96` |

When upgrading the Blood pin, verify these files against the new compiler
release and update them, their checksums here, and `blood/VERSION` together.
CI compares the bundled files with the repository copies and the checksum-verified
compiler download.
