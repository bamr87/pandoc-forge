# PRD — pandoc-forge

> **Status: accepted as the MVP baseline (scaffold, 2026-12-16).** pandoc-forge is the fleet's universal document input/output layer: pandoc as the engine, invoked as an external process, with profiles per repository type, a Lua filter library, a plugin API, a CLI, a GitHub Action and a full-featured VS Code extension. Governing rules: [CONSTITUTION.md](CONSTITUTION.md) (a spoke of the hub constitution). Research: [docs/research/build-vs-adopt.md](docs/research/build-vs-adopt.md). Features: [features/features.yml](features/features.yml) (`FEAT-NNN`, the generated trace is in § 6).

## 1. Problem

Every repository in the fleet has documentation in a different shape: Jekyll Markdown with Liquid and front matter (zer0-mistakes, it-journey), Django projects with reStructuredText and Sphinx, MkDocs sites, the hub's harness docs with their one-paragraph-per-line rule, slide decks, PDFs for print. Each one has its own export path, its own parser quirks, and no shared way to turn one form into another. A maintainer who wants a docx from a Jekyll post, a reveal.js deck from a README, or Markdown from a client's Word document does it by hand, differently each time, and nothing a third party builds can plug into that.

pandoc already reads and writes almost every documentation format through one document model. What is missing is the layer around it: finding and invoking it safely, per-repo-type defaults, a filter library, a plugin contract, structured errors, and surfaces (editor, CLI, CI) that share one behaviour. That layer is pandoc-forge.

## 2. Goals and non-goals

**Goals**

- One request shape and one deterministic argument vector for every conversion, on every surface.
- Profiles for each repository type in the fleet, as plain pandoc defaults files anyone can run with `pandoc --defaults`.
- A plugin manifest and API other tools can target without touching this repo.
- A VS Code extension that covers the whole daily loop: convert, export, import, batch, preview, profiles, filters, citations, diagnostics, doctor, trust.
- A security model in which no document, profile, manifest or setting can run code the user did not approve.
- Everything testable without pandoc on the developer machine; the real pandoc runs in CI.

**Non-goals**

- Replacing pandoc, re-implementing any reader or writer, or bundling pandoc (GPL) into this MIT repo.
- Replacing Jekyll, Sphinx, MkDocs or Quarto as site generators; pandoc-forge feeds and reads them.
- A second Markdown parser or a preview that is not pandoc-rendered.
- Publishing to the VS Code Marketplace or npm from CI (the maintainer publishes).
- Installing pandoc, Typst or LaTeX on anyone's machine.

## 3. Decisions this PRD rests on

The build-vs-adopt survey ([docs/research/build-vs-adopt.md](docs/research/build-vs-adopt.md)) fixes: pandoc 3.x as the engine (process boundary, min 3.1); defaults files as the profile format; Lua as the filter language; Lua custom readers/writers as the format-plugin path; citeproc for citations; Typst as the default PDF engine with LaTeX engines selectable; `pandoc/actions/setup` in CI; `pandoc server` and pandoc-wasm as follow-ups; Quarto, vscode-pandoc and Markdown Preview Enhanced not adopted.

## 4. Users

| Id | As a… | I want… | So that… |
| --- | --- | --- | --- |
| US1 | maintainer of a fleet repo | to export any doc in my repo to docx, PDF, slides or HTML with the repo's profile | the output follows the repo's conventions without my remembering pandoc flags |
| US2 | technical writer | to import a Word or HTML document into clean Markdown with its images extracted | I can bring outside content into the repo in one step |
| US3 | editor user | a live preview of what pandoc will produce, errors in the Problems panel, and a status bar that tells me which pandoc and profile are active | I see problems where I write, not in a terminal |
| US4 | plugin author | a documented manifest to contribute filters, profiles, templates, readers and writers | my work plugs into every surface at once |
| US5 | CI author | one Action step that installs pandoc and runs the same conversions the editor does | docs build the same way everywhere |
| US6 | security-minded maintainer | nothing to run from a cloned repo until I trust it | a malicious profile or plugin in a PR cannot execute on my machine |
| US7 | hub operator | the harness docs and Jekyll sites to share one transformation tool | the fleet's documentation framework has a single engine |

## 5. Requirements

Requirement ids are stable and never reused. A feature in [features/features.yml](features/features.yml) cites the ids it serves.

### Functional requirements

- FR1: **Universal input/output layer.** The core turns one conversion request `{input, from, to, output, profile, filters, bibliography, csl, engine, extraArgs}` into a pandoc argument vector for any input format pandoc reads and any output format it writes, including PDF through a selectable engine.
- FR2: **pandoc detection and version check.** The core finds pandoc through an explicit setting, then `PATH`, then well-known install locations on macOS, Linux and Windows; reads `pandoc --version`; rejects versions below 3.1 with a clear message; never crashes when pandoc is absent.
- FR3: **Structured diagnostics.** pandoc's stderr is parsed into diagnostics with severity (error or warning), message, and file, line and column when pandoc reports them, so every surface can show them in place.
- FR4: **Profiles are defaults files.** A profile is a pandoc defaults YAML plus comment-header metadata (`name`, `description`, `targets`). The core resolves profiles from the workspace (`.pandoc-forge/profiles/*.yaml`, `**/*.defaults.yaml`) and from the bundled library, and reports which one is active.
- FR5: **Plugin API and manifest.** A plugin is a directory with `forge-plugin.yml` (`name`, `version`, `apiVersion: 1`, `filters`, `profiles`, `templates`, `readers`, `writers`, `capabilities` with `exec: false` by default), validated against a published JSON Schema; the core discovers plugins under `.pandoc-forge/plugins/` and exposes what they contribute to every surface.
- FR6: **Lua filter library.** The repo ships Lua filters for the fleet's needs (strip or keep Jekyll Liquid, include files, admonitions and callouts, Mermaid passthrough), each selectable by name and each covered by a golden test.
- FR7: **CLI.** `pandoc-forge convert`, `batch`, `profiles` and `doctor` expose the core from the command line with the same behaviour as the editor.
- FR8: **VS Code extension.** A single extension, `bamr87.pandoc-forge`, provides the capabilities in FR15–FR26, with command palette entries and editor and explorer context menus.
- FR9: **GitHub Action.** A composite action installs pandoc with `pandoc/actions/setup` and runs the CLI so a consuming repository converts documents in CI with one step.
- FR10: **Jekyll/zer0 and Django integration.** Bundled profiles keep Jekyll front matter and produce kramdown-friendly GFM for zer0-mistakes sites, and produce Sphinx-friendly reStructuredText for Django docs; the harness-docs profile writes one paragraph per line.
- FR11: **Testing and golden files.** Unit tests run with a mocked pandoc runner and a mocked VS Code API; golden input/output pairs run with the real pandoc in CI and skip when pandoc is absent; lint and typecheck gate every PR; CI packages the `.vsix` as an artifact.
- FR12: **Security and trust.** Non-Lua filters from a plugin are refused unless the workspace explicitly trusts that plugin; plugin paths never escape their directory; in an untrusted VS Code workspace the extension runs in limited mode (no filters, no plugins, no workspace-level executable settings); the output channel logs the exact command and never a secret.
- FR13: **Citations.** `--citeproc` with bibliography and CSL from settings or from the document's front matter, on every surface.
- FR14: **Interoperability.** The core reads a Quarto-style `_extensions/<name>/_extension.yml` filter layout as a plugin source, and `doctor` detects pandoc-crossref and PDF engines on `PATH` without vendoring any of them.
- FR15: **Convert with a format picker.** Convert the current file or the current selection to any pandoc output format, chosen from a QuickPick populated by `pandoc --list-output-formats` (with a static fallback list).
- FR16: **Profile selection.** Pick the active profile from workspace and bundled profiles; the choice is remembered per workspace.
- FR17: **Live HTML preview.** A webview renders the document through pandoc, re-rendered on save and on a debounced edit, with a locked Content Security Policy and local resources only.
- FR18: **Export commands.** One command each for docx, PDF (configured engine), EPUB, HTML, Typst, LaTeX and reveal.js slides, writing next to the source or into the configured output directory.
- FR19: **Import.** Import docx, HTML, ODT and EPUB into Markdown with media extracted into a folder beside the output.
- FR20: **Batch convert.** Convert every matching file in a folder (explorer context menu) with a progress notification and cancellation.
- FR21: **Status bar and menus.** A status bar item shows the pandoc version and active profile and opens the profile picker; every command is in the palette; editor and explorer context menus carry the common ones.
- FR22: **Settings.** `pandocForge.pandocPath`, `pdfEngine`, `defaultProfile`, `luaFilters`, `bibliography`, `csl`, `outputDirectory`, `extraArgs`, `preview.debounceMs`, `trustPlugins`, typed and documented, with the executable ones restricted in untrusted workspaces.
- FR23: **Problems panel and output channel.** pandoc errors and warnings appear as diagnostics on the source document; an output channel shows the exact command and pandoc's output.
- FR24: **Lua filter selection.** A multi-select QuickPick of workspace and bundled Lua filters, applied to conversions and the preview.
- FR25: **pandoc-missing detection and Doctor.** When pandoc is missing or too old every command shows an install-help message instead of failing; `Pandoc Forge: Doctor` reports the pandoc path and version, PDF engines, pandoc-crossref, resolved profiles and plugins, and the trust state.
- FR26: **Workspace trust.** The extension declares limited support for untrusted workspaces and disables filters, plugins and workspace-level executable settings there.
- FR27: **pandoc server transport (follow-up).** The core can optionally talk to `pandoc server` instead of spawning a process per conversion, behind the same request shape.
- FR28: **No-install fallback (deferred).** A pandoc-wasm fallback for environments without pandoc, pending a license review.
- FR29: **Templates library.** Pandoc templates and reference documents (docx, odt, pptx) the profiles can point at.

### Non-functional requirements

- NFR1: **No shell execution.** pandoc and filters run through an argument vector (`execFile`); nothing from a document, profile, manifest or setting is interpolated into a shell string; untrusted plugins never execute.
- NFR2: **Deterministic output.** The same input, profile, filters and pandoc version produce the same argument vector and the same output bytes; no timestamps or machine-specific paths are injected.
- NFR3: **Engine boundary.** pandoc ≥ 3.1 is supported and the latest release is tested in CI; pandoc is never linked, vendored or bundled.
- NFR4: **Graceful degradation.** A missing or too-old pandoc, engine or filter is a reported state, never an uncaught exception, on every surface.
- NFR5: **Minimal CI privileges.** Workflows run with `permissions: contents: read`; nothing publishes to the Marketplace or npm from CI.
- NFR6: **Platforms.** The core and CLI run on Node 20+; the extension targets VS Code ≥ 1.104 on macOS, Linux and Windows.
- NFR7: **Responsiveness.** Conversions have a timeout and are cancellable; the preview debounces edits (default 500 ms) and never blocks the editor.
- NFR8: **Governance.** Every user-facing feature is catalogued with a stable id and its requirement ids in the same PR that ships it; the PRD trace is generated, never hand-edited.

## 6. Feature catalog

## Feature catalog

<!-- features:start v1 · generated by bamr87/bamr87 tools/governance_lint.py prd-sync from features/features.yml — edit the catalog, then re-run; do not edit this table by hand -->
Every user-facing capability has a stable id in the feature catalog [`features/features.yml`](features/features.yml). Each entry names the PRD requirements it serves (`prd:`); the trace below is the reverse view.

| ID | Feature | Status | Where | Requirements |
| --- | --- | --- | --- | --- |
| [FEAT-001](features/features.yml) | Conversion request → deterministic pandoc argument vector | shipped | [`packages/core/src/args.ts`](packages/core/src/args.ts) · [`packages/core/README.md`](packages/core/README.md) | FR1, NFR1, NFR2, NFR7 |
| [FEAT-002](features/features.yml) | pandoc detection and version check | shipped | [`packages/core/src/detect.ts`](packages/core/src/detect.ts) · [`packages/core/README.md`](packages/core/README.md) | FR2, NFR3, NFR4 |
| [FEAT-003](features/features.yml) | Structured diagnostics from pandoc stderr | shipped | [`packages/core/src/diagnostics.ts`](packages/core/src/diagnostics.ts) · [`packages/core/README.md`](packages/core/README.md) | FR3 |
| [FEAT-004](features/features.yml) | Profile resolution (pandoc defaults files + metadata) | shipped | [`packages/core/src/profiles.ts`](packages/core/src/profiles.ts) · [`profiles/README.md`](profiles/README.md) | FR4 |
| [FEAT-005](features/features.yml) | Fleet profiles: generic, jekyll-zer0, django-docs, harness-docs, slides-revealjs, print-pdf-typst | shipped | [`profiles/`](profiles) · [`profiles/README.md`](profiles/README.md) | FR4, FR10 |
| [FEAT-006](features/features.yml) | Plugin manifest (forge-plugin.yml, apiVersion 1) with JSON Schema and trust gate | shipped | [`packages/core/src/plugins.ts`](packages/core/src/plugins.ts) · [`docs/plugin-api.md`](docs/plugin-api.md) | FR5, FR12, NFR1 |
| [FEAT-007](features/features.yml) | Lua filter library with golden tests | shipped | [`filters/`](filters) · [`filters/README.md`](filters/README.md) | FR6, FR11 |
| [FEAT-008](features/features.yml) | CLI: convert, batch, profiles, doctor | shipped | [`packages/cli/src/cli.ts`](packages/cli/src/cli.ts) · [`packages/cli/README.md`](packages/cli/README.md) | FR7 |
| [FEAT-009](features/features.yml) | GitHub Action: install pandoc and run the CLI | partial | [`action/action.yml`](action/action.yml) · [`action/README.md`](action/README.md) | FR9 |
| [FEAT-010](features/features.yml) | VS Code: convert file or selection with a format picker | shipped | [`packages/vscode/src/commands/convert.ts`](packages/vscode/src/commands/convert.ts) · [`packages/vscode/README.md`](packages/vscode/README.md) | FR8, FR15 |
| [FEAT-011](features/features.yml) | VS Code: profile selection | shipped | [`packages/vscode/src/commands/profiles.ts`](packages/vscode/src/commands/profiles.ts) · [`packages/vscode/README.md`](packages/vscode/README.md) | FR8, FR16 |
| [FEAT-012](features/features.yml) | VS Code: live HTML preview (CSP-locked webview) | shipped | [`packages/vscode/src/preview.ts`](packages/vscode/src/preview.ts) · [`packages/vscode/README.md`](packages/vscode/README.md) | FR8, FR17, NFR7 |
| [FEAT-013](features/features.yml) | VS Code: export to docx, PDF, EPUB, HTML, Typst, LaTeX, reveal.js | shipped | [`packages/vscode/src/commands/export.ts`](packages/vscode/src/commands/export.ts) · [`packages/vscode/README.md`](packages/vscode/README.md) | FR8, FR18 |
| [FEAT-014](features/features.yml) | VS Code: import docx, HTML, ODT, EPUB into Markdown with media extraction | shipped | [`packages/vscode/src/commands/import.ts`](packages/vscode/src/commands/import.ts) · [`packages/vscode/README.md`](packages/vscode/README.md) | FR8, FR19 |
| [FEAT-015](features/features.yml) | VS Code: batch convert a folder with progress and cancellation | shipped | [`packages/vscode/src/commands/batch.ts`](packages/vscode/src/commands/batch.ts) · [`packages/vscode/README.md`](packages/vscode/README.md) | FR8, FR20, NFR7 |
| [FEAT-016](features/features.yml) | VS Code: status bar item, command palette and context menus | shipped | [`packages/vscode/src/statusBar.ts`](packages/vscode/src/statusBar.ts) · [`packages/vscode/README.md`](packages/vscode/README.md) | FR8, FR21 |
| [FEAT-017](features/features.yml) | VS Code: settings | shipped | [`packages/vscode/package.json`](packages/vscode/package.json) · [`packages/vscode/README.md`](packages/vscode/README.md) | FR8, FR22 |
| [FEAT-018](features/features.yml) | VS Code: Problems panel diagnostics and output channel | shipped | [`packages/vscode/src/diagnostics.ts`](packages/vscode/src/diagnostics.ts) · [`packages/vscode/README.md`](packages/vscode/README.md) | FR8, FR23, FR3 |
| [FEAT-019](features/features.yml) | VS Code: Lua filter selection | shipped | [`packages/vscode/src/commands/filters.ts`](packages/vscode/src/commands/filters.ts) · [`packages/vscode/README.md`](packages/vscode/README.md) | FR8, FR24 |
| [FEAT-020](features/features.yml) | VS Code: citations (citeproc, bibliography, CSL) | shipped | [`packages/vscode/src/pandocService.ts`](packages/vscode/src/pandocService.ts) · [`packages/vscode/README.md`](packages/vscode/README.md) | FR8, FR13 |
| [FEAT-021](features/features.yml) | VS Code: graceful pandoc-missing detection and Doctor | shipped | [`packages/vscode/src/commands/doctor.ts`](packages/vscode/src/commands/doctor.ts) · [`packages/vscode/README.md`](packages/vscode/README.md) | FR8, FR25, NFR4 |
| [FEAT-022](features/features.yml) | VS Code: workspace trust (limited mode) | shipped | [`packages/vscode/src/trust.ts`](packages/vscode/src/trust.ts) · [`packages/vscode/README.md`](packages/vscode/README.md) | FR8, FR26, FR12 |
| [FEAT-023](features/features.yml) | Test suite: unit (mocked runner, mocked vscode), lint, typecheck, golden | shipped | [`vitest.config.ts`](vitest.config.ts) · [`tests/README.md`](tests/README.md) | FR11 |
| [FEAT-024](features/features.yml) | CI workflow with .vsix artifact | shipped | [`.github/workflows/ci.yml`](.github/workflows/ci.yml) · [`AGENTS.md`](AGENTS.md) | FR11, NFR5 |
| [FEAT-025](features/features.yml) | Interop: Quarto-style _extensions/ layout and pandoc-crossref detection | shipped | [`packages/core/src/plugins.ts`](packages/core/src/plugins.ts) · [`docs/plugin-api.md`](docs/plugin-api.md) | FR14 |
| [FEAT-026](features/features.yml) | pandoc server transport (follow-up) | planned | [`packages/core/`](packages/core) · [`docs/research/build-vs-adopt.md`](docs/research/build-vs-adopt.md) | FR27 |
| [FEAT-027](features/features.yml) | pandoc-wasm no-install fallback (deferred, license review first) | planned | [`packages/core/`](packages/core) · [`docs/research/build-vs-adopt.md`](docs/research/build-vs-adopt.md) | FR28 |
| [FEAT-028](features/features.yml) | Templates library (reference docs and pandoc templates) | planned | [`templates/`](templates) · [`templates/README.md`](templates/README.md) | FR29 |

**Requirement → feature trace**

| Requirement | Features |
| --- | --- |
| FR1 | FEAT-001 |
| NFR1 | FEAT-001, FEAT-006 |
| NFR2 | FEAT-001 |
| NFR7 | FEAT-001, FEAT-012, FEAT-015 |
| FR2 | FEAT-002 |
| NFR3 | FEAT-002 |
| NFR4 | FEAT-002, FEAT-021 |
| FR3 | FEAT-003, FEAT-018 |
| FR4 | FEAT-004, FEAT-005 |
| FR10 | FEAT-005 |
| FR5 | FEAT-006 |
| FR12 | FEAT-006, FEAT-022 |
| FR6 | FEAT-007 |
| FR11 | FEAT-007, FEAT-023, FEAT-024 |
| FR7 | FEAT-008 |
| FR9 | FEAT-009 |
| FR8 | FEAT-010, FEAT-011, FEAT-012, FEAT-013, FEAT-014, FEAT-015, FEAT-016, FEAT-017, FEAT-018, FEAT-019, FEAT-020, FEAT-021, FEAT-022 |
| FR15 | FEAT-010 |
| FR16 | FEAT-011 |
| FR17 | FEAT-012 |
| FR18 | FEAT-013 |
| FR19 | FEAT-014 |
| FR20 | FEAT-015 |
| FR21 | FEAT-016 |
| FR22 | FEAT-017 |
| FR23 | FEAT-018 |
| FR24 | FEAT-019 |
| FR13 | FEAT-020 |
| FR25 | FEAT-021 |
| FR26 | FEAT-022 |
| NFR5 | FEAT-024 |
| FR14 | FEAT-025 |
| FR27 | FEAT-026 |
| FR28 | FEAT-027 |
| FR29 | FEAT-028 |
<!-- features:end -->

## 7. Success criteria

- A maintainer with pandoc installed converts a Jekyll post to docx and a README to reveal.js from VS Code without reading pandoc's manual.
- A repository with no pandoc installed opens the extension and sees a doctor message, not an error.
- Every bundled profile is a valid `pandoc --defaults` file (CI proves it) and every bundled filter has a passing golden test.
- A third-party plugin with a Python filter is refused until the workspace trusts it, and the refusal says why.
- CI is green and the `.vsix` artifact installs in VS Code.

## 8. Open questions

1. pandoc-wasm license (FR28).
2. Whether the hub's documentation framework mandates a profile per repository type (Tools bot direction).
3. Whether `pandoc server` becomes the default transport for the extension once FR27 lands.
