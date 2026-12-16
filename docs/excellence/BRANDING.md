# OCX Branding Policy and Audit

## Goal

OCX is the product identity. User-facing CLI, TUI, Android, diagnostics and current documentation should say **OCX** or **engine**, not present the product as an upstream release.

## Decision: user-facing vs internal identifiers

Rename user-facing product/help/output strings to OCX or “engine”. Do **not** rename:

- `@opencode/*` TypeScript packages and imports;
- upstream source paths, APIs, service registration and patch targets;
- license/copyright notices;
- historical reports and audit evidence;
- technical compatibility references that must identify the pinned upstream revision.

Renaming internal package identifiers would turn a small overlay into a hard fork, break every patch, and destroy reproducible upstream synchronization. That is an engineering regression, not independence.

## Changed in this pass

- CLI root description: “OCX command line interface” (not “OpenCode eXtended”).
- `ocx version` human label: “Engine version”.
- Remote/doctor/security labels: engine service/config/server/paths.
- `ocx native` help: native engine command surface.
- Android: engine version label, engine command text, engine server wording, legacy pairing-link wording.
- Current docs: product prose uses “engine”/“upstream engine”; technical provenance and legal attribution are retained.

## Audit rule

Run before release:

```sh
grep -rn "OpenCode" README.md docs/remote docs/cli-reference.md overlay/packages/cli/src overlay/packages/ocx/src remote/android/app/src/main
```

Every remaining occurrence must be classified as legal attribution, internal upstream identifier, historical evidence, or a technical compatibility reference. A user-facing product claim using the upstream name is a branding defect.

## Status

PARTIAL: user-facing strings and primary docs changed; internal identifiers intentionally retained. No formal trademark/legal clearance is claimed.
