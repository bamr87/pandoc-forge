# Changelog

All notable changes to this project are documented in this file. Versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html). Once release-please is adopted this file is written from Conventional Commit PR titles; until then entries are added by the PR that ships the change.

## [Unreleased]

### Added

- `@pandoc-forge/core`: pandoc detection (setting → PATH → common paths, min 3.1), deterministic argument builder, `execFile` runner with timeout and cancellation, stderr → structured diagnostics, profiles (defaults files + comment header), plugin manifests (`forge-plugin.yml`, apiVersion 1, JSON Schema, trust gate), Quarto `_extensions/` interop, doctor (FEAT-001…006, 025).
- Lua filter library with golden tests: `strip-jekyll-liquid`, `include-files`, `admonitions`, `mermaid-passthrough` (FEAT-007). Fleet profiles: `generic`, `jekyll-zer0`, `django-docs`, `harness-docs`, `slides-revealjs`, `print-pdf-typst` (FEAT-005).
- `pandoc-forge` CLI: `convert`, `batch`, `profiles`, `doctor` (FEAT-008). Composite GitHub Action on `pandoc/actions/setup` (FEAT-009, partial).
- VS Code extension MVP: convert with format picker, convert selection, profile and Lua filter selection, live CSP-locked preview, exports (docx, PDF via configured engine, EPUB, HTML, Typst, LaTeX, reveal.js), import with media extraction, batch convert with progress and cancellation, status bar and context menus, settings, Problems-panel diagnostics and output channel, citations, pandoc-missing detection and Doctor, limited mode in untrusted workspaces (FEAT-010…022).
- CI: lint, typecheck, unit tests, real-pandoc golden tests, `.vsix` packaging and upload as artifact `pandoc-forge-vsix` (FEAT-023, FEAT-024).
- Repository scaffold: governance (AGENTS.md, PRD, feature catalog, constitution, amendment log), build-vs-adopt research record, npm-workspaces skeleton (`@pandoc-forge/core`, `pandoc-forge` CLI, the VS Code extension).
