# Third-party models and voice artifacts

OCX does not bundle large model weights in the executable. Voice models are optional downloads with pinned hashes.

| Artifact | Source | License | Size (bytes) | SHA-256 |
| --- | --- | --- | --- | --- |
| whisper.cpp CLI (v1.9.2 win32-x64) | GitHub release `ggml-org/whisper.cpp` | MIT | 8,194,445 | `49dcc16de826f20bd53d44f947a1ae49dfa81f86cad67a64d80820cb192d674a` |
| whisper.cpp CLI (v1.9.2 linux-x64) | same | MIT | 9,497,583 | `46811a3ecf584307480a220b9ef5ff81b7b22dc41577cbc274ce3afc61f753b1` |
| Piper CLI (2023.11.14-2 win64) | GitHub release `rhasspy/piper` | MIT | 22,477,236 | `f3c58906402b24f3a96d92145f58acba6d86c9b5db896d207f78dc80811efcea` (computed during testing; not downloaded by OCX) |
| Piper Arabic voice `ar_JO-kareem-medium` | `rhasspy/piper-voices` | per voice (review before redistribution) | 63,201,294 | `9e95cab07b679da603bba17c4dec7ab3111320571964ee95c0379603c086491e` (test only) |
| `ggml-tiny.bin` | `ggerganov/whisper.cpp` on Hugging Face | MIT (OpenAI Whisper weights) | 77,691,713 | `be07e048e1e599ad46341c8d2a135645097a538221678b7acdd1b1919c6e1b21` |
| `ggml-base.bin` | same | MIT | 147,951,465 | `60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe` |
| `ggml-small.bin` | same | MIT | 487,601,967 | `1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b` |

- Model downloads go only to `https://huggingface.co/ggerganov/whisper.cpp/...`; redirects are limited to `*.huggingface.co` / `*.hf.co`.
- The downloaded file is rejected if its size exceeds the manifest, its SHA-256 differs, or the final host is unexpected.
- The whisper.cpp CLI is downloaded by `voice setup` on Windows x64 and Linux x64 from the pinned GitHub release; macOS requires a user-provided engine in this release.
- Piper voices are not downloaded by OCX. A configured voice model is the user's responsibility; record its license before redistribution.

## Model limitations

The models are multilingual, including Arabic, English and French. Accuracy varies by model, dialect, microphone and domain. OCX does not claim dialect-level support without testing.
