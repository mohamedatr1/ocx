# Regression policy

1. Every bug fix adds a test that fails before the fix and passes after, unless the bug is platform-only and the platform is unavailable; then record the manual verification limitation.
2. Every security fix adds a regression test and a note in `reports/vulnerability-findings.md`.
3. Upstream syncs run the compatibility contract and the upstream CLI suite; failures are classified as upstream/environment/OCX.
4. Local patches to upstream files require an entry in `docs/upstream/local-patches.md` and a test where practical.
5. Do not weaken a test to make a release pass. If a test is wrong, fix the test with an explanation in the same commit.
6. Flaky tests are quarantined only with an issue, an owner and a deadline; they are reported as skipped, never passed.
7. Release candidates require a clean working tree, frozen install, package tests, CLI contract, built artifact verification and security audit.
