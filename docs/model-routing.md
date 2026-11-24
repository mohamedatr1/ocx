# Model routing and benchmarks

OCX recommends models from live OpenCode model metadata. It does not replace the provider system and does not switch models automatically.

## Commands

```sh
ocx model list
ocx model recommend --task refactoring
ocx model recommend --task security --json
ocx model profiles
ocx model benchmark --model provider/model --runs 3
ocx model config
```

## Task categories

`explanation`, `exploration`, `refactoring`, `architecture`, `debugging`, `tests`, `security`, `documentation`, `large-context`.

The scoring weights context window, catalog price (when available), tool capability, reasoning variants and recency. A user profile for the category adds a strong preference. Large-context tasks penalize models under 100k context. Tool-required tasks penalize models whose metadata does not advertise tools.

## Cost

Costs are **estimates** derived from the untiered input/output metadata price for an explicit 25k input + 2k output token assumption. They are labelled as estimates and are `null` when the provider catalog has no reliable price. Actual provider billing is authoritative.

## Benchmarks

`ocx model benchmark` runs a trivial prompt through `ocx run` for each model and records wall-clock latency, success count and timestamp in `<data>/model-benchmarks.json`. Token/cost fields are only recorded when the provider output exposes them. Recommendations then include the measured result.

This measures the full local agent path (server, provider, tool loop), not raw model latency. It is not a coding benchmark.

## Safety

- Recommendations are advisory; automatic switching is off (`models.autoSwitch` defaults to false).
- The command does not send your source code anywhere by itself. Running a benchmark sends the trivial prompt to the selected provider, exactly like `ocx run`.
- Benchmarking many models costs money and time; use an explicit list and small `--runs`.

## Limitations

Benchmarks were not run against a real provider on the build host. The scoring engine and cost labelling are unit-tested. Live `model list`/`recommend` returned 603 models after the final build. If the live server cannot provide the list, OCX falls back to the bundled models.dev catalog and clearly labels availability as unconfirmed.
