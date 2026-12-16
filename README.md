# pandoc-forge

> Universal document transformation for the bamr87 fleet and anyone who plugs in: one pandoc-powered input/output path for every documentation form, with profiles per repo type, a Lua filter library, a plugin API, a CLI, a GitHub Action and a full-featured VS Code extension.

**Mission.** pandoc-forge's direction is to become the universal document transformation layer for the fleet and for anyone who plugs into it. The three missions are in [constitution § 1](CONSTITUTION.md#1-mission).

## What it is

[pandoc](https://pandoc.org) already reads and writes almost every documentation format. pandoc-forge does not replace it; it wraps it as an external process and adds what a fleet of repositories needs around it:

- **One request shape** (`input, from, to, output, profile, filters, bibliography, csl, engine, extraArgs`) turned into a deterministic pandoc argument vector, run with a timeout and cancellation, never through a shell.
- **Profiles** are plain pandoc defaults files plus a comment header: `generic`, `jekyll-zer0` (front matter preserved, kramdown-friendly GFM), `django-docs`, `harness-docs`, `slides-revealjs`, `print-pdf-typst`.
- **A Lua filter library** (`strip-jekyll-liquid`, `include-files`, `admonitions`, `mermaid-passthrough`), each with a golden test.
- **A plugin manifest** (`forge-plugin.yml`, `apiVersion: 1`, JSON Schema) so other tools can contribute filters, profiles, templates, readers and writers, with a trust gate for anything that is not Lua.
- **Surfaces:** `@pandoc-forge/core` (library), `pandoc-forge` (CLI), a VS Code extension (convert, export, import, batch, live preview, profiles, filters, citations, diagnostics, doctor) and a composite GitHub Action.

The build-vs-adopt record behind every one of those choices is [docs/research/build-vs-adopt.md](docs/research/build-vs-adopt.md).

## Documentation

- [docs/README.md](docs/README.md) — the docs index
- [docs/research/build-vs-adopt.md](docs/research/build-vs-adopt.md) — why pandoc, defaults files, Lua filters, Typst, and what was deliberately not adopted
- [docs/plugin-api.md](docs/plugin-api.md) — the plugin manifest contract
- [profiles/README.md](profiles/README.md) and [filters/README.md](filters/README.md) — the profile and filter libraries
- [packages/vscode/README.md](packages/vscode/README.md) — the VS Code extension: commands, settings, security
- [action/README.md](action/README.md) — the GitHub Action
- [tests/README.md](tests/README.md) — golden tests

## Getting started

pandoc must be installed separately (`brew install pandoc`, `apt install pandoc`, `winget install JohnMacFarlane.Pandoc`, or the [official installers](https://pandoc.org/installing.html)); pandoc-forge never installs it for you. Minimum pandoc 3.1.

```bash
npm install
npm run build
npm run cli -- doctor                         # where pandoc is, which version, which profiles resolve
npm run cli -- convert README.md --to docx -o README.docx --profile generic
```

The VS Code extension is packaged as a `.vsix` by CI (artifact `pandoc-forge-vsix`) and installed with **Extensions: Install from VSIX…**; it is not published to the Marketplace. The full command list is in [AGENTS.md](AGENTS.md#stack--commands).

## Contributing

- [AGENTS.md](AGENTS.md) — how to work here (humans and AI agents)
- [Contributing guide](https://github.com/bamr87/bamr87/blob/main/templates/community/CONTRIBUTING.md) (the fleet default; this repo has no local copy yet)
- Work arrives as a handoff issue; the first is [#1](https://github.com/bamr87/pandoc-forge/issues/1)

## Governance

- [CONSTITUTION.md](CONSTITUTION.md) — the rules every change must satisfy (a spoke of the [hub constitution](https://github.com/bamr87/bamr87/blob/main/docs/constitution.md))
- [amendments/README.md](amendments/README.md) — the amendment log
- [PRD.md](PRD.md) — requirements (`FRn` / `NFRn`) and the generated feature trace
- [features/features.yml](features/features.yml) — the feature catalog (`FEAT-NNN`)

## Roadmap

Tracked on the hub's [Fleet project](https://github.com/users/bamr87/projects/14) and in this repo's issues; planned features are `status: planned` rows in the [feature catalog](features/features.yml).

## Changelog

[CHANGELOG.md](CHANGELOG.md) · [Releases](https://github.com/bamr87/pandoc-forge/releases) (none cut yet)

## Security

[SECURITY.md](SECURITY.md) — private reporting, response window, what is in scope.

## License

[MIT](LICENSE) © 2026 Amr Abdel-Motaleb. pandoc itself is GPL-2.0-or-later and is invoked as a separate process, never bundled.

---

Part of the [bamr87 fleet](https://github.com/bamr87/bamr87) · direction set by the Tools bot, executed by Claude Code (hub constitution § 26) · maintained by [@bamr87](https://github.com/bamr87)
