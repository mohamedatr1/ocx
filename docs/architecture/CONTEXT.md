# Context construction and token accounting

## Upstream path

`packages/core/src/session/model-request.ts` builds each provider request from:

1. agent/system instructions and rendered instruction sources;
2. the session transcript converted by `to-llm-message.ts`;
3. tool schema definitions and tool results;
4. model/provider metadata and generation options;
5. plugin `context`, `generate` and `compaction` transformations.

OCX adds one system trust boundary and egress redaction; it does not silently
rewrite transcript content.

## Token accounting

Upstream uses a `chars / 4` estimate for fitting the output limit, with 15%
headroom and a 1% window reserve. It is an estimate, not a provider tokenizer.
OCX context packing uses the same explicit estimate and never presents it as
exact.

## Task-scoped packing

`overlay/packages/ocx/src/context/pack.ts` is the deterministic packer:

- caller-supplied candidates carry an id, source, text and relevance score;
- duplicate normalized text is dropped;
- candidates are ranked by score and accepted only in whole units until the
  token/item budget is reached;
- the result records omitted/duplicate counts, a stable cache key and
  limitations.

The packer does not invent relevance, fetch files or claim quality. Callers must
label repository/tool/memory/web text as untrusted data and preserve provenance.

## Measurement policy

Quality and token cost must be compared against the same task with a full
context baseline. Use the evaluation lab and record model, task, tokens, latency
and pass/fail; do not compare against a different prompt or model. A packer
result alone is not evidence of better task quality.

## Measured baseline (synthetic)

`bun run context:bench` builds a 200-file TypeScript fixture, indexes it, retrieves
for `needleSymbol`, and packs to a 1,200-token budget.

| Metric | Result |
| --- | ---: |
| Full-context estimate | 23,224 tokens |
| Packed context | 43 tokens |
| Estimated token reduction | 99.8% |
| Target symbol recall | 1.0 |
| Packed items | 2 |

This proves the retrieval/packing path finds and preserves a known target while
cutting estimated tokens. It is not a model-task quality result; run the eval
lab against the same task and model for a quality comparison.
