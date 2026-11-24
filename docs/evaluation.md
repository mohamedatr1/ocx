# Agent evaluation lab

OCX includes a deterministic evaluation harness for coding tasks. It is designed to make claims reproducible, not to produce attractive scores.

## Tasks

`ocx eval list` shows the built-in corpus:

| ID | Task | Test |
| --- | --- | --- |
| `typescript-add` | implement a missing function | `bun test` |
| `typescript-bug` | fix validation behavior | `bun test` |
| `typescript-rename` | rename a symbol across files | `bun test` |
| `typescript-docs` | write requested documentation | `bun run check.ts` |

Each task has a fixed file set, prompt, test command, timeout and version. The corpus is embedded in the binary, so it works without network access.

## Run

```sh
ocx eval run --model provider/model
ocx eval run --model provider/model --task typescript-add --json
ocx eval compare
ocx eval report --file reports/eval.md
```

`--model` is required so no provider is selected silently. Each task runs in a fresh temporary directory under the OCX temp root and is removed unless `--keep` is set. The test runs after the agent, and both exit codes are recorded.

## Metrics

- task success rate, test pass rate;
- execution time per task;
- agent/test exit codes;
- token and cost fields only when the agent JSON output exposes reliable values (otherwise `null`);
- notes for timeouts, truncation and retained workspaces.

Results are stored in `<data>/eval/results.json`, last 50 runs. Reports include the OCX version, upstream version and platform for reproducibility.

## Security

The built-in corpus is trusted. OCX does not yet run arbitrary benchmark repositories or SWE-bench tasks; an adapter would require its own licensing, resource limits, consent and sandbox plan. Evaluation code and test commands run on the host with timeouts. Do not add a task that downloads or executes untrusted code without a review.

## Limitations

- The harness was exercised with an injected fake agent (unit test), not a real provider on the build host.
- Scores depend on the model, provider, prompt, tool loop and machine; compare runs from the same OCX version and environment.
- There is no statistical significance claim for small task counts.
