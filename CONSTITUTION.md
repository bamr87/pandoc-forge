<!-- kit: governance v0.1.1 · seeded from bamr87/bamr87 templates/governance/ by the work order bamr87/pandoc-forge#1. Owned by this repo after seeding;
     change it ONLY through an amendment record in amendments/ (see § 8). Validate: python3 <hub>/tools/governance_lint.py check . -->
# pandoc-forge — Constitution

> The rules every change to this repo must satisfy, whoever makes it — a human or an AI agent.
> Agents read this before [AGENTS.md](AGENTS.md) conventions, the [PRD](PRD.md), or the
> [feature catalog](features/features.yml). Ratified by merged PR; amended only per § 8.
> This is a **spoke** constitution: it defers to the hub constitution, [bamr87/bamr87 docs/constitution.md](https://github.com/bamr87/bamr87/blob/main/docs/constitution.md), wherever the two disagree (§ 9).

## 1. Mission

This repo's direction is to become the universal document transformation layer for the bamr87 fleet and for anyone who plugs into it: one pandoc-powered input/output path for every documentation form.

1. Provide data, tools, resources and transparency for all stakeholders in document transformation — technical writers, developers, publishers, maintainers of documentation systems — and the general public.
2. Make every documentation form convertible to every other through one engine: profiles for each repository type, a filter library, and deterministic, reviewable output that a human can diff and trust.
3. Be the platform others plug into: a stable plugin API and manifest, a CLI, an editor front door, a CI action and a documented engine boundary, each governed, tested and open.

The README and AGENTS.md one-liners match this direction and link here.

_Source: this section; [PRD.md](PRD.md) § 1; hub constitution § 31._

## 2. Invariants (non-negotiable)

1. **pandoc is the engine, invoked as an external process.** pandoc (GPL-2.0-or-later) is never linked, vendored or bundled into this MIT repo. The minimum supported version is 3.1; the latest release is what CI tests.
2. **No shell strings, ever.** pandoc and every filter run through an argument vector (`execFile`), never through a shell. Nothing a document, profile, plugin manifest or workspace setting contains is interpolated into a command string.
3. **Untrusted code does not run.** A plugin's non-Lua filter (Python, shell, JSON-pipe) runs only when the workspace is trusted and the plugin is explicitly trusted; plugin paths never escape the plugin directory. In an untrusted VS Code workspace the extension runs in limited mode: no filters, no plugins, no workspace-level executable settings.
4. **Profiles are pandoc defaults files.** A profile is a pandoc defaults YAML plus descriptive metadata; this repo does not invent a configuration language. A profile that pandoc cannot read is a bug.
5. **Deterministic output.** The same input, profile, filters and pandoc version produce the same argument vector and the same bytes. No timestamps or machine-specific paths are injected.
6. **pandoc missing is a state, not a crash.** Every surface detects a missing or too-old pandoc and says how to install it.
7. **No secrets.** Nothing in this repo, its logs, its output channel or its CI prints or stores a credential. CI runs with `contents: read` and never publishes to the VS Code Marketplace.
8. **Licenses are respected.** AGPL code (Quarto's extension) is never copied. GPL filters (pandoc-crossref) are detected, never vendored. Seeded Lua filters from pandoc/lua-filters (MIT) keep their attribution.
9. **Every user-facing feature has a catalog entry** in [features/features.yml](features/features.yml) with a stable `FEAT-NNN` id, a `status`, a location and the PRD requirement ids it serves, added in the same PR as the feature.

## 3. Authority and precedence

When two documents disagree, the higher one wins and the lower one is fixed in the same PR:

1. The hub constitution ([bamr87/bamr87 docs/constitution.md](https://github.com/bamr87/bamr87/blob/main/docs/constitution.md)) and its ratified amendments, where they bind spokes (§ 9)
2. This constitution (and its ratified amendments in [amendments/](amendments/))
3. [AGENTS.md](AGENTS.md) — how to work here (commands, conventions, Definition of Done)
4. [PRD.md](PRD.md) — what the product must do (requirement ids `FRn` / `NFRn`)
5. [features/features.yml](features/features.yml) — what it does today (stable feature ids `FEAT-NNN`)
6. Research records in [docs/research/](docs/research/) and ADRs in `docs/adr/` (when present) — why a decision was made
7. Code, tests, generated files

## 4. Roles: humans and AI agents

| Actor | May | May not |
| --- | --- | --- |
| Maintainer (Amr, human) | Ratify amendments, PRD changes and releases by merging PRs; change settings, secrets, branch protection; publish to the Marketplace or npm | — |
| Tools bot (Grok; owner of this constitution, direction) | Propose direction-setting PRs: this constitution, amendment records, the PRD, the feature catalog, research; file and comment on issues; hand software work to Claude Code through an issue stating goal, acceptance criteria and constraints (hub § 26.4, § 28) | Open implementation PRs; push product commits; merge |
| Claude Code (executor) | Execute every software change against a handoff issue; open implementation PRs on a branch with Conventional Commit titles; update the feature catalog, PRD block and docs in the same PR as the change; propose amendments | Merge its own PRs; push to `main` (the empty-repo scaffold under work order #1 was the one exception); force-push; approve or close PRs; change repo settings or branch protection; print or commit secrets; invent features or requirements (unknown = **TBD**) |
| Any other AI agent | Read this file first; review; comment | Anything in the two "may not" cells above |

## 5. How the artifacts relate

| Artifact | Answers | Owned by | Rule |
| --- | --- | --- | --- |
| `CONSTITUTION.md` | What must always hold | Maintainer (direction: Tools bot) | Changes only by amendment (§ 8) |
| `amendments/NNNN-*.md` | How and why the rules changed | Proposer → maintainer | Append-only; ratified by merged PR |
| `AGENTS.md` / `CLAUDE.md` | How to work here | Repo | Must link this file; `CLAUDE.md` imports `@AGENTS.md` |
| `PRD.md` | What the product must do | Maintainer | Requirements carry stable ids (`FRn`, `NFRn`), never reused |
| `features/features.yml` | What the product does, where, proven how | Repo | Every user-facing feature has an id, `status`, location and `prd:` refs |
| PRD "Feature catalog" block | PRD → feature trace | Generated | `governance_lint.py prd-sync` (hub tool); never hand-edit |
| `docs/research/*.md` | What was surveyed before a build-or-adopt decision | Proposer | One record per survey, dated; cited by the PRD |
| `docs/plugin-api.md` + `plugins/schema/` | The contract third parties build against | Repo | `apiVersion` is bumped only by amendment; the schema is the source of truth |
| `profiles/*.yaml` | The fleet's defaults files | Repo | Each one is a valid pandoc defaults file; metadata lives in its comment header |
| `CHANGELOG.md` | What shipped | release tooling | Written from Conventional Commits once release-please is adopted; until then the shipping PR adds the entry |

## 6. Change process

| Change | Required in the same PR |
| --- | --- |
| Typo, docs fix, refactor with no user-visible effect | Conventional Commit title |
| New or changed user-facing feature | Entry in `features/features.yml` (`status`, `link`/`docs`, `prd:`), regenerated PRD block, CHANGELOG entry |
| New or changed requirement | PRD edit with a new `FRn`/`NFRn` id (ids are never reused), feature `prd:` refs updated |
| New or changed profile or filter | A golden test under `tests/golden/`, the profile or filter README row |
| Change to the plugin manifest contract | Schema change, `docs/plugin-api.md` update, migration note; a breaking change bumps `apiVersion` and needs an amendment |
| Hard-to-reverse technical decision | A research record in `docs/research/` or an ADR in `docs/adr/` |
| Change to this constitution | Amendment record in `amendments/` (§ 8) |

## 7. Quality gates

Every PR passes, locally and in `.github/workflows/ci.yml`:

```bash
npm install
npm run lint          # eslint (typescript-eslint, flat config)
npm run typecheck     # tsc, every workspace
npm test              # vitest: core with a mocked runner, extension against a mocked vscode API
npm run test:golden   # real-pandoc golden tests; skipped locally when pandoc is absent, required in CI
npm run package       # @vscode/vsce package → the .vsix artifact (never publish)
```

A PR that touches a Lua filter or a profile also passes its golden test with the real pandoc in CI. Nothing here installs pandoc on a developer machine; CI installs it with `pandoc/actions/setup`.

## 8. Amendments

This constitution changes only through a numbered record in [amendments/](amendments/) (`NNNN-kebab-slug.md`, copied from [0000-template.md](amendments/0000-template.md)):

1. **Propose** — open a PR that adds the record (`Status: proposed`) *and* the edit to this file it describes. Name what it affects: constitution sections, PRD requirement ids, feature ids.
2. **Review** — the maintainer reviews; an agent never approves or merges its own amendment.
3. **Ratify** — merging the PR ratifies it. The record says `Status: ratified` and `Ratified by:` the PR. A rejected or withdrawn PR keeps its record with that status; numbers are never reused.
4. **Supersede** — a later amendment may replace an earlier one; mark the old record `superseded by NNNN`.

Records are append-only history: fix a ratified rule with a new amendment, never by editing an old record. [0001](amendments/0001-ratify-constitution.md) ratifies this document.

## 9. Relation to the hub

1. **Spoke.** pandoc-forge is a member of the bamr87 fleet, governed by the hub constitution. Hub sections that bind every repo apply here without restating them, in particular § 12 (merge authority and the review gate), § 22 (repository cap: this repo was created under a maintainer-approved consolidation, recorded in the hub amendment `pandoc-forge-document-io`), § 26 (Claude Code executes; Grok bots set direction), § 28 (Grok ↔ Claude Code governance), § 29 (every agent is registered and measured) and § 31 (mission statements and the about section).
2. **Executor rule (hub § 26).** Every change that modifies software here is executed by Claude Code from a handoff issue; the Tools bot (Grok) and its subagents set direction only. Only the maintainer merges.
3. **Conflict.** Where this constitution is more specific than the hub (the engine boundary, the trust model, the profile and plugin contracts), it holds; where it contradicts the hub, the hub wins and this file is amended.
4. **Adoption of hub kits.** Shared CI, release, schema and agent kits are seeded from the hub's `templates/`; this repo adopts them rather than hand-rolling equivalents, and declares deviations in AGENTS.md **Standard deviations**.
