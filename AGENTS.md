<!-- kit: sdlc (AGENTS.md is the canonical agent instructions file; CLAUDE.md is a pointer to it) · agent-context v0.7.0 conventions -->
# pandoc-forge

> pandoc-forge's direction is to become the universal document transformation layer for the bamr87 fleet and for anyone who plugs into it: one pandoc-powered input/output path for every documentation form. See [constitution § 1](CONSTITUTION.md#1-mission).

Read [CONSTITUTION.md](CONSTITUTION.md) before changing anything: it is the highest-precedence rule set here (after the hub constitution it defers to) and wins over this file when they disagree.

## What this repo is

An npm-workspaces monorepo (TypeScript, Node 20+ at runtime, Node 22+ for the dev toolchain) that wraps [pandoc](https://pandoc.org) as an external process and gives the fleet one way to convert any documentation form into any other: a thin core library (`@pandoc-forge/core`), a CLI (`pandoc-forge`), a VS Code extension, a GitHub Action, a library of pandoc defaults files ("profiles") for each repository type, a Lua filter library, and a plugin manifest other tools can target. It serves maintainers of documentation-heavy repos (Jekyll sites, Django projects, the hub's harness docs), technical writers, and third parties who want to plug a format, filter or profile into one engine. A change is done when lint, typecheck and unit tests pass locally, the golden tests pass in CI with the real pandoc, the `.vsix` packages, the feature catalog and docs say what changed, and nothing executes a shell string or an untrusted plugin.

## Stack & commands

pandoc is **not** installed on the maintainer's machines and this repo never installs it system-wide. Unit tests mock the pandoc runner; golden tests skip locally when pandoc is absent and run in CI, where `pandoc/actions/setup` installs it.

```bash
npm install                                  # all workspaces (no lockfile is committed)
npm run lint                                 # eslint, flat config, typescript-eslint
npm run typecheck                            # tsc --noEmit in every workspace
npm test                                     # vitest unit tests (core: mocked runner; extension: mocked vscode API)
npm run test:golden                          # golden tests with the real pandoc (skips when pandoc is absent; PANDOC_REQUIRED=1 makes absence a failure)
npm run build                                # core → cli → extension (esbuild bundle)
npm run package                              # @vscode/vsce package → packages/vscode/*.vsix (never publish)
npm run cli -- doctor                        # run the CLI from source: convert | batch | profiles | doctor
```

| Scope | Command |
| --- | --- |
| One workspace's tests | `npx vitest run packages/core` |
| One test file | `npx vitest run packages/core/src/args.test.ts` |
| Golden case regeneration (CI only, pandoc present) | `GOLDEN_UPDATE=1 npm run test:golden` then review the diff |
| Extension in a dev host | open `packages/vscode` in VS Code and press F5 (`Run Extension`) |

## Layout

| Path | What lives there |
| --- | --- |
| `packages/core/` | `@pandoc-forge/core`: find pandoc (setting → PATH → common paths), version check, build an argument vector from a conversion request, run with timeout and cancellation (`execFile`, never a shell), parse stderr into diagnostics, resolve profiles and plugin manifests |
| `packages/cli/` | `pandoc-forge` CLI on the core: `convert`, `batch`, `profiles`, `doctor` |
| `packages/vscode/` | The VS Code extension (`bamr87.pandoc-forge`): commands, preview webview, status bar, diagnostics, settings, trust handling |
| `profiles/` | Pandoc defaults files for each repo type: `generic`, `jekyll-zer0`, `django-docs`, `harness-docs`, `slides-revealjs`, `print-pdf-typst`. Metadata is in each file's comment header; the YAML body is pandoc's, nothing else |
| `filters/` | The Lua filter library (`strip-jekyll-liquid`, `include-files`, `admonitions`, `mermaid-passthrough`), each with a golden test |
| `plugins/` | The `forge-plugin.yml` JSON Schema and example plugins; the contract is [docs/plugin-api.md](docs/plugin-api.md) |
| `templates/` | Pandoc templates and reference docs the profiles point at |
| `action/` | The composite GitHub Action (installs pandoc with `pandoc/actions/setup`, runs the CLI) |
| `tests/` | Golden input/output pairs and the golden runner (`tests/golden/`) |
| `docs/` | Operator and contributor docs, indexed in [docs/README.md](docs/README.md); research records under `docs/research/` |
| `features/` | The feature catalog `features.yml` (`FEAT-NNN`, schema `features/v1`) |
| `amendments/` | The constitution's append-only amendment log |
| `.github/workflows/` | `ci.yml`: lint, typecheck, unit tests, pandoc install, golden tests, `.vsix` packaging and upload |

## Conventions

- **Backlog of record:** GitHub Issues in this repo, mirrored on the hub's Fleet project. Work arrives as a handoff issue with goal, acceptance criteria and constraints (hub constitution § 26, § 28); the first one is [#1](https://github.com/bamr87/pandoc-forge/issues/1).
- **Definition of Done:** the quality gates in constitution § 7, the catalog and docs updated in the same PR, and the PR body saying what was verified and what was not.
- **Decisions:** build-or-adopt surveys in `docs/research/` (dated, with sources); hard-to-reverse technical choices as ADRs in `docs/adr/` when the first one is needed.
- **Commits:** Conventional Commits (`feat fix docs style refactor test chore perf ci build`), scoped by package (`feat(vscode): …`, `fix(core): …`). The PR title is the squash subject.
- **Branches:** `feat/`, `fix/`, `docs/`, `refactor/`, `test/`, `ci/` or `chore/` off `main`. Never push to `main` (the empty-repo scaffold was the one exception, under work order #1).
- **Changelog:** `CHANGELOG.md` gets its entry from the shipping PR until release-please is adopted; never edit a version number by hand.
- **Dependencies are always latest:** caret ranges, no exact pins, no committed lockfiles (hub rule). The one exception is `@types/vscode`, pinned to the `engines.vscode` floor because `vsce` refuses a types version newer than the engine.
- **Markdown** is one paragraph per line.
- **pandoc invocation:** always through `@pandoc-forge/core`'s runner (an argument vector); never `child_process.exec`, never a template string. A new pandoc flag is added in `packages/core/src/args.ts` with a unit test, not inline in a command.
- **Profiles:** a new profile is a pandoc defaults file with the comment header (`# name:`, `# description:`, `# targets:`), a row in `profiles/README.md` and a golden test. Paths inside a profile use `${.}` so the file works from any cwd.
- **Filters:** Lua only in this repo. A filter seeded from pandoc/lua-filters keeps its attribution line. Every filter has `tests/golden/<filter>/` with input, expected output and a `case.yml`.
- **Plugins:** `forge-plugin.yml` validates against `plugins/schema/forge-plugin.schema.json`; `capabilities.exec` defaults to `false`; a non-Lua filter is refused unless the workspace trusts the plugin.
- **Never:** push to `main`, merge or approve a PR, force-push, commit lockfiles or secrets, suppress type errors (`as any`, `@ts-ignore`), leave empty exception handlers, install pandoc or anything else system-wide on a developer machine, publish to the Marketplace or npm from CI, or edit the generated PRD feature block by hand.

## Fleet context

Member of the bamr87 fleet, managed from the hub [bamr87/bamr87](https://github.com/bamr87/bamr87) (registry `_data/projects.yml`; standards in `docs/specs/`, the Universal Project Standard). Once vendored there as a submodule under `projects/`, commit and push here first; the hub bumps its pointer afterwards. Shared CI, release, schema and agent kits are seeded from the hub's `templates/`; adopt those over hand-rolled equivalents. The fleet's documentation framework ([hub docs/specs/DOCS.md](https://github.com/bamr87/bamr87/blob/main/docs/specs/DOCS.md)) is the first consumer of this tool: the `harness-docs` and `jekyll-zer0` profiles exist for it.

## Agent roles (hub constitution § 26)

| Actor | Does | Does not |
| --- | --- | --- |
| **Claude Code** (executor) | Execute every software change from a handoff issue; open implementation PRs | Merge; push to `main`; change settings; print secrets |
| **Tools bot** (Grok; owner of direction here) and its subagents | Propose direction-setting PRs (constitution, amendments, PRD, catalog, research); file and comment on issues; hand off execution | Open software PRs; merge |
| **Amr** (maintainer) | Ratify by merging; settings, secrets, branch protection, publishing | — |

Fallback: if Claude Code is unavailable or out of budget, stop and wait for Amr's explicit OK.

## Governance

Read [CONSTITUTION.md](CONSTITUTION.md) first; it changes only through a numbered record in [amendments/](amendments/README.md), ratified by the maintainer merging the PR. Every user-facing feature has a stable id in [features/features.yml](features/features.yml) with `status`, location and the PRD requirement ids it serves; the PRD's "Feature catalog" block is generated from it with the hub tool (`python3 <bamr87/bamr87>/tools/governance_lint.py prd-sync . --write`; check with `… check .`). Never hand-edit that block.

## Standard deviations

- `@types/vscode` is pinned exactly (not a caret range) to the `engines.vscode` floor: `@vscode/vsce` rejects a types version newer than the declared engine.
- `CHANGELOG.md` is hand-maintained by the shipping PR until release-please is adopted (follow-up).
- Golden tests need pandoc and therefore pass only in CI; locally they skip. The CI job is the gate.
