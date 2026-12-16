# OCX Excellence Baseline

> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../../docs/remote/END_TO_END_GUIDE.md).


Captured: 2026-12-03  
Repository: `F:/ocx-standalone`  
Purpose: establish one reproducible evidence set before further changes. Numbers from different builds are never combined.

## 1. Identity

| Field | Value |
| --- | --- |
| OCX repository HEAD | `8574b9588001b71fabdb7e8e6053e1296ae8ee6c` |
| Working tree | Dirty; the current implementation is uncommitted on top of HEAD. `git status --porcelain` is the authority. |
| Upstream checkout | OpenCode `v2.4.3`, `4e517ca4987fd57daffef1b47dd16c31c165b114` |
| Overlay patches | 29 (`patches/0001`–`0029`), ownership check PASS |
| Bun | 1.4.5 |
| Node | v24.14.1 |
| Host | Windows 10.0.26300 x64 |
| Android release APK | `artifacts/ocx-remote-1.0.0-rc.1.apk`, SHA-256 `897296c0a87a85285e5c7431295b2eb33f137a7c6bfd6d852f87fac92e1b91b0` |
| Windows host binary | `artifacts/ocx-windows-x64/bin/ocx.exe`, SHA-256 `973c1a1912cbfc4a318638e4d2620f257ab04af9bec1736a75bb6cf12d69c489` |

The host binary was rebuilt with `OCX_BUILD_NO_MINIFY=1 OCX_BUILD_NO_BYTECODE=1` and `OPENCODE_CHANNEL=stable` after the excellence changes. It is larger than the intended minified artifact but contains the current code. The APK was rebuilt with lint disabled to fit the memory budget.

## 2. Evidence categories

| Category | Evidence |
| --- | --- |
| Current local tree | Commands in this document executed on the dirty tree above. |
| Historical artifact | `251b3d9a40` and its 270 tests / 1,792 assertions are retained in `reports/FINAL_REPORT.md` as history, not current acceptance. |
| Current tests | 278 pass / 0 fail, 1,839 assertions (`bun test` in `upstream/packages/ocx`). |
| Typechecks | CLI 2,313 files and TUI 2,019 files pass against v2.4.3. |
| Repository gate | `bun run check`: separation, repo hygiene, import boundary, 29 patches and identity PASS. |
| Android | `ProtocolTest`, `PairingProofTest`, `PairingApiTest` BUILD SUCCESSFUL. |
| Build | Windows x64 host and signed release APK; not a six-target current build. |
| External validation | BLOCKED, unchanged. |

## 3. Evidence discrepancy resolution

The historical final report contained two different test counts:

- 270 tests / 1,792 assertions belonged to historical artifact `251b3d9a40`.
- 271 / 1,797 belonged to the 2026-12-02 local tree; 274 / 1,811 belonged to Phase 1; 278 / 1,839 is the current Phase 2 tree.
- The Phase 1 tree had 274 tests / 1,811 assertions; the Phase 2 tree adds cancellation, non-idempotent retry, environment-filter and sandbox regressions and now has 278 tests / 1,839 assertions.

These are three different source states. No single row in this document combines them. The current acceptance evidence is the dirty tree at HEAD `8574b95` with the counts above.

## 4. Reproduced commands

```sh
bun run check
bun test --cwd upstream/packages/ocx
bun run --cwd upstream/packages/cli typecheck
bun run --cwd upstream/packages/tui typecheck
bun run --cwd upstream/packages/cli test test/remote-auth.test.ts test/remote-contract.test.ts test/remote-integration.test.ts
```

Android:

```sh
cd remote/android
JAVA_HOME=<jdk17> ANDROID_HOME=<android-sdk> gradle --offline :app:testDebugUnitTest \
  --tests dev.ocx.remote.ProtocolTest \
  --tests dev.ocx.remote.PairingProofTest \
  --tests dev.ocx.remote.PairingApiTest
```

## 5. Known baseline limitations

- The working tree is uncommitted, so the build identity is the source HEAD plus dirty overlay content. Builds from this tree are not reproducible from the commit alone.
- No current hosted CI run corresponds to this revision.
- Only Windows x64 was built locally; the other five targets are historical evidence.
- No physical Android device, human voice corpus, independent review or public signing owner is available.
- The project-local APK/release key is not an independent trust anchor.

These are recorded as limitations, not converted into passes.
