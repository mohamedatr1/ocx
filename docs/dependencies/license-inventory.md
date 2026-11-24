# License inventory

| Component | License | Obligation / note |
| --- | --- | --- |
| OpenCode upstream | MIT | retain copyright and permission notice |
| OCX-owned code | MIT | same notice; NOTICE records the fork |
| Bun runtime | MIT | binary embeds Bun; retain Bun license notices |
| `jsonc-parser` | MIT | retain notice |
| `minimatch` | ISC | retain notice |
| Upstream workspace dependencies | mixed (mostly MIT/ISC/Apache-2.0) | SBOM lists all; review any copyleft/source-available entries before release |
| whisper.cpp | MIT | external optional engine; not redistributed |
| whisper.cpp models | MIT (OpenAI Whisper weights) | optional download; model manifest records license |
| Piper | MIT | optional external engine |
| Piper voices | per-voice (commonly CC-BY/MIT) | not bundled; document the chosen voice license before distribution |

## Release checks

- The generated `sbom.cdx.json` is published with artifacts.
- Any dependency without a declared license is a release blocker until reviewed.
- “Open weights” is not treated as “unrestricted license”. Voice packs are audited separately.
- Upstream notices are preserved in `LICENSE` and `NOTICE`.

No legal advice is provided; this is an engineering inventory.
