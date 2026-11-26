# Quality gate

`ocx verify` detects a project's ecosystem and runs its own checks with evidence. It is not another agent and does not edit code unless auto-fix is explicitly enabled.

## Commands

```sh
ocx verify --dry-run
ocx verify --yes
ocx verify --changed --yes
ocx verify --staged --yes
ocx verify --security --yes
ocx verify --format json --yes
ocx verify --report reports/verify.md --yes
ocx verify --fix --yes
```

Non-interactive runs require `--yes`. The command prints the exact argv array it will execute.

## Detection

| Ecosystem | Detected from | Example checks |
| --- | --- | --- |
| Node/Bun | package.json + lockfile | scripts `format:check`, `lint`, `typecheck`, `test`, `build`, `check` |
| Python | pyproject/setup.cfg/requirements | `ruff check .`, `pytest -q`, `mypy .` when installed/configured |
| Go | go.mod | `go vet ./...`, `go test ./...` |
| Rust | Cargo.toml | `cargo fmt --check`, `cargo test --all-targets`, `cargo check --all-targets` |
| Java | pom.xml or Gradle | `mvn -q test`, Gradle wrapper `test` |
| .NET | `.sln`/`.csproj` | `dotnet test` |
| PHP | composer.json | `composer test` when configured |

Missing executables are reported as `skipped`, never `passed`. A run where no check actually executed exits `3` and is never reported as PASSED. Hopeless checks are not forced onto projects.

## Execution safety

- `Bun.spawn` with `cmd` + argv; no shell string interpolation.
- Working directory is the project root.
- Per-check timeout (config or `--timeout`), output caps and truncation markers.
- No silent dependency installation.
- A skipped check is never a pass.

## Results

Every result is `passed`, `failed`, `skipped`, `not-applicable` or `not-verified`, with exit code, duration, command source and captured stdout/stderr. JSON and Markdown reports use the same fields.

`--security` adds secret and dependency summaries to the report. Secret findings include rule/location/fingerprint, never the value.

## Auto-fix

`--fix` runs only fix commands that detection identified (`lint:fix` when a `lint` script exists, etc.), bounded by `quality.autoFixRetries`. It captures a git diff before/after, shows that changes occurred, reruns verification, and never commits, pushes, discards user changes or performs unbounded retries.

## Exit codes

- 0: at least one check executed, all executed checks passed, and security found no issues;
- 1: a check failed, timed out, security found an issue, or a check was `not-verified`;
- 2: usage/consent error;
- 3: nothing applicable was detected or no check actually executed.

Markdown/JSON report files are redacted with the same secret rules as terminal output.
