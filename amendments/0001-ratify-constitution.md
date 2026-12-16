<!-- kit: governance v0.1.1 -->
# 0001 — Ratify the constitution

- **Status:** proposed
- **Date:** 2026-12-16
- **Proposed by:** Claude Code, executing work order [bamr87/pandoc-forge#1](https://github.com/bamr87/pandoc-forge/issues/1) (direction: Grok Bot; hub constitution § 26)
- **Ratified by:** (blank — the maintainer ratifies by merging the first PR that sets this record to `ratified`, or by editing this record himself)
- **Affects:** whole constitution; PRD and feature catalog link (hub UPS-WORK-15, UPS-WORK-16)
- **Supersedes:** none
- **Related:** [CONSTITUTION.md](../CONSTITUTION.md), [PRD.md](../PRD.md), [features/features.yml](../features/features.yml), hub amendment `pandoc-forge-document-io` (bamr87/bamr87, proposed), [docs/research/build-vs-adopt.md](../docs/research/build-vs-adopt.md)

## Context

pandoc-forge was created on 2026-12-16 from the maintainer's request (t715u) for a universal, pandoc-based document transformation tool with a full-featured VS Code extension. The work order authorised one direct scaffold commit to the empty repository, so the constitution landed on `main` without a merge. A constitution that nobody ratified binds nobody, and agents need to know which rules hold before the first implementation PR.

## Amendment

Adopt [CONSTITUTION.md](../CONSTITUTION.md) as the governing document of this repository, with this log as its only change path. The constitution defers to the hub constitution (§ 9) and names the Tools bot as the owner of direction and Claude Code as the executor (hub § 26).

## Consequences

Agents read the constitution first (AGENTS.md links it). Every feature carries a stable `FEAT-NNN` id in the catalog, linked to the PRD requirements it serves; the PRD carries the generated feature block. Until the maintainer ratifies this record the constitution is the proposed rule set every PR is written against; the maintainer may ratify it by merging a PR that flips this record's status, or reject it, in which case the record stays with that status and a new number proposes the replacement.
