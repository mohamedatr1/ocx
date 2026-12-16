# Benchmark Methodology

Status: **DEFINED, NOT YET EXECUTED ON REAL REPOSITORIES**.

## Principles

- Pin every repository revision and license.
- Use isolated disposable worktrees; never modify the user's active portfolio.
- Record exact model, provider, token budget, time budget, OS, arch, Bun/Node version and OCX build.
- Separate correctness from speed and token use.
- Use hidden/independently constructed acceptance tests.
- Repeat stochastic runs; report distribution, not one best run.
- Include unseen tasks to detect memorization.

## Repository tiers

| Tier | Shape |
| --- | --- |
| Small | single app, <500 files |
| Medium | multi-package workspace, 5k–20k files |
| Large | mixed-language, 50k+ files with generated/vendor exclusions |

Fixtures should include TypeScript/JavaScript, Python, a mixed-language repo, heavy tests, generated files and large lockfiles.

## Task suite

Simple bug fix, multi-file feature, cross-module API change, database/schema change, regression debugging, dependency upgrade, refactor, security fix, concurrency bug, performance optimization, test repair, malformed provider response, repository exploration, multi-step implementation.

Each task records: initial revision, prompt, hidden acceptance, constraints, security/performance limits and scoring.

## Metrics

- Completion rate and correctness/test pass rate.
- Regression rate, security-policy violations, human interventions.
- False-completion rate (claimed done without required evidence).
- Tokens input/output per task; tool-result size.
- Time to first useful action and total completion time.
- Retry count, failed work, peak RSS/CPU.
- Retrieval recall/precision/top-k and irrelevant-context ratio.
- Maintainability/explanation quality via independent review.

## Admission rule

A performance or quality claim is valid only for the exact benchmark version and build. Historical synthetic indexing numbers are not used as a coding-agent benchmark.
