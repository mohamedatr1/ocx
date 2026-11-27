# Verification policy

`ocx verify` is the project-aware quality gate. It records a versioned JSON or
Markdown report and never claims a pass when zero checks executed.

## Modes

| Mode | Selection | Purpose |
| --- | --- | --- |
| default | all detected checks | full project gate |
| `--changed` | working-tree changes, including untracked | fast pre-commit gate |
| `--staged` | staged files and staged content | pre-commit gate |
| `--impact` | changed files plus indexed importer/reference/test annotations | impact-aware review |

`--impact` never silently skips checks. It adds deterministic notes from the
local index: direct importers, referenced exported symbols, related test paths
and confidence limitations. If the project is not indexed, it reports why the
annotation is unavailable. `--changed`, `--staged` and `--impact` are mutually
exclusive.

## Gates

- **Tests:** ecosystem detection runs the project's test, lint and format
  commands with argv execution, bounded time and capped output.
- **Secrets:** `--security` scans the selected files (staged content when
  staged), honors trusted allowlists, and records only rule/location/fingerprint.
- **Dependencies:** `--security` runs the configured offline/online dependency
  inventory; critical findings fail CI.
- **Packaging:** release packaging requires a signed manifest when
  `OCX_RELEASE_REQUIRE_SIGNING=1`; the release verifier checks all hashes.
- **Environment:** project commands run with the minimal allowlisted environment
  from `quality/runner.ts`, not provider credentials.

## Evidence

`--format json` and `--format markdown`, optionally with `--report`, produce a
machine-readable report containing root, mode, changed files, per-check status,
exit code, duration, truncation, security summary, notes and the final verdict.
Reports redact secrets. A failed or timed-out check is never recorded as passed.

## Exit codes

`0` all executed checks and security gates passed; `1` a check failed; `3` no
check executed or verification could not be established; `2` usage/consent
error. `--dry-run` prints the plan without executing project code.
