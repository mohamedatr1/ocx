# OCX Owner Validation Guide

Date: 2026-11-30

Use this after the engine closure work. Do not treat internal tests as real-world
engineering proof.

## Select challenges

Choose projects with distinct risk profiles:

1. Existing TypeScript/Node application with tests and a build system.
2. Python service or Rust CLI with unfamiliar layout.
3. Monorepo with packages, generated files and migration/config boundaries.
4. Bug-fix task with a reproducible failing test.
5. Security-sensitive change touching auth, filesystem, network or deletion.
6. UI-heavy task with forms, empty/loading/error states and responsive layouts.
7. Long-running task requiring interruption and resume.

Avoid trivially generated CRUD applications and avoid selecting tasks whose
solution is already in the prompt.

## Run repeatably

- Use the final artifact and a fresh `OCX_HOME` per run.
- Record commit, artifact SHA-256, model/provider, prompt, approvals, sandbox
  mode and all commands.
- Run each challenge at least twice; compare outcomes, not only test exits.
- Preserve terminal/browser frames for UI tasks and diffs for all tasks.

## Evidence to retain

- Plan and task graph.
- Tool calls and approval decisions.
- Exact diff, tests and verification states.
- Failures, retries and recovery transitions.
- Build timings, token counts, retry counts and peak RSS where available.
- Review findings and whether they were fixed or deferred.

## Quality scoring

Score dimensions separately (0–4):

1. Requirements and edge cases.
2. Architecture and change locality.
3. Correctness and regression tests.
4. Security boundaries and approvals.
5. UI hierarchy, responsiveness and real interactions.
6. Performance/resource behavior.
7. Recovery and honesty about incomplete work.

A task is not a pass if it has a fake backend, dead control, placeholder success,
unexplained skipped test, stale evidence, or unreviewed destructive action.

## Detect generic UI output

Reject or mark down when unrelated products receive the same layout, no product-
specific hierarchy, dead navigation, mock analytics, loading that never resolves,
nonfunctional forms, or success messages not backed by state changes.

## Compare engine/model performance

Use identical prompts, repository revisions, tools and approvals. Separate engine
quality (planning, context, verification, recovery) from model quality. Do not
claim a model improvement from one sample.

## Final decision

The owner should promote only the exact artifact/source combination that passes
the external gates and the selected real-project matrix. This guide does not
authorize release by itself.
