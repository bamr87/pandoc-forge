<!-- kit: governance v0.1.1 -->
# Amendments — pandoc-forge

> The append-only log of numbered changes to the constitution, ratified only when the maintainer merges the PR.

The append-only log of changes to [the constitution](../CONSTITUTION.md). Process: constitution § 8.

- Copy [0000-template.md](0000-template.md) to `NNNN-kebab-slug.md` (next free number) with `Status: proposed`; the PR carries the record **and** the constitution edit it describes.
- Status: `proposed` → `ratified` (PR merged) | `rejected` | `withdrawn` | `superseded`. Numbers are never reused.
- Validate: `python3 <bamr87/bamr87>/tools/governance_lint.py check .`

| # | Title | Status | Affects |
| --- | --- | --- | --- |
| [0001](0001-ratify-constitution.md) | Ratify the constitution | proposed | whole constitution; PRD and feature catalog link |
