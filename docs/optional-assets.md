# Optional asset strategy

OCX keeps the base install small and treats large or platform-specific assets
as explicit optional downloads.

| Asset | Default | Source | Integrity |
| --- | --- | --- | --- |
| whisper.cpp engine | not bundled; downloaded on demand | pinned upstream release | SHA-256 manifest in `voice/models.ts` |
| Whisper models | not bundled | pinned model manifest | SHA-256 + size + license check |
| Piper voice | optional | user-selected voice | user must verify license |
| Android APK/AAB | separate artifact | OCX release evidence | APK signer + SHA-256 |
| Eval fixtures | generated locally | repository source | no network |
| Large language models | never bundled | user/provider configuration | not distributed by OCX |

## Rules

- No optional asset is fetched without an explicit command or config opt-in.
- Downloads use HTTPS, reject redirects outside the pinned host, enforce size
  limits, and verify a pinned hash before use.
- Model/voice licenses are recorded before redistribution; absence of a license
  means do not redistribute.
- Optional assets never become a hidden release dependency. The host binary
  must start and run basic commands without them.
- The release SBOM covers bundled code; downloaded models and voices are
  recorded separately with source, hash and license.
