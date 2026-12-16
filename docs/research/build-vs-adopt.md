# Build vs adopt — pandoc-forge engine and ecosystem survey

> What pandoc-forge adopts from the pandoc ecosystem, what it defers, what it builds itself, and what it refuses, with the license reasoning behind each line. Surveyed 2026-12-16 against the live GitHub API by Grok Bot; written up by Claude Code under work order [#1](https://github.com/bamr87/pandoc-forge/issues/1).

- **Status:** adopted as the basis of the scaffold and the MVP; revisit when pandoc 4 or a license change lands
- **Owner:** Tools bot (direction), Claude Code (execution)
- **Cited by:** [PRD.md](../../PRD.md) § 3, [CONSTITUTION.md](../../CONSTITUTION.md) § 2

## 1. The question

The maintainer asked for "a universal document/transformation tool that others can plug into", using pandoc as the core, with a full-featured VS Code extension first. The fleet already has Jekyll sites (zer0-mistakes, it-journey), Django projects, MkDocs and the hub's own harness docs, each with its own Markdown dialect and its own export path. The question for each candidate below was: adopt it as is, adopt it behind an interface, defer it, build our own, or refuse it. Two constraints shaped every answer: this repo is MIT, and pandoc is not installed on the maintainer's Mac, so nothing may assume a local pandoc.

## 2. Summary table

| Candidate | State on 2026-12-16 | License | Decision |
| --- | --- | --- | --- |
| pandoc 3.14 ([jgm/pandoc](https://github.com/jgm/pandoc)) | released 2026-11-12 | GPL-2.0-or-later | **Adopt as the engine**, as an external process. Min 3.1, tested on latest |
| pandoc defaults files | built in | — | **Adopt as the profile format** |
| pandoc Lua filters | built in, in-process | — (library: MIT) | **Adopt as the primary filter/plugin language** |
| pandoc custom readers/writers (Lua) | built in | — | **Adopt** as the plugin path for new formats |
| `pandoc server` / pandoc-server | built in | — | **Adopt later** as an optional core transport |
| pandoc-wasm ([pandoc/pandoc-wasm](https://github.com/pandoc/pandoc-wasm)) | active | NOASSERTION | **Defer**; license review first |
| citeproc (`--citeproc`) | built in | — | **Adopt** for citations and bibliographies (CSL) |
| pandoc-crossref | active | GPL-2.0 | **Optional external filter**, detected, never vendored |
| Panflute | active | BSD-3-Clause | **Allowed for third-party plugins**, not used by the core |
| Typst / LaTeX engines | active | Apache-2.0 / various | **Adopt both PDF engines**; default `typst` |
| reveal.js, docx, EPUB, HTML writers | built in | — (reveal.js: MIT) | **Adopt** pandoc's writers, reference docs and templates |
| Quarto ([quarto-dev/quarto](https://github.com/quarto-dev/quarto)) | very active | GPL-2.0 CLI; AGPL-3.0 VS Code extension | **Do not adopt as core**; interoperate with its `_extensions/` layout |
| vscode-pandoc (ChrisChinchilla) | maintained, basic export | MIT | **Build our own**, borrow ideas |
| Markdown Preview Enhanced | very active, preview-centric | — | **Do not adopt** |
| pandoc/actions `setup` | maintained | MIT | **Adopt** in CI and in our GitHub Action |

## 3. Each decision in full

### 3.1 pandoc 3.14 — adopt as the engine, as a process

pandoc is the only tool that reads and writes the whole matrix the fleet needs (Markdown dialects, reStructuredText, DocBook, HTML, docx, odt, EPUB, LaTeX, Typst, reveal.js, Jupyter, man pages and more) with one abstract document model in between. It released 3.14 on 2026-11-12 and has a monthly-ish cadence. Its license is GPL-2.0-or-later. Linking to it, embedding it, or shipping it inside this repo would make this repo a derivative work. Invoking it as a separate process with an argument vector does not: the GPL's boundary is the program, and a program that *runs* pandoc is not a derivative of pandoc. Therefore the core spawns `pandoc` (found through a setting, then `PATH`, then well-known install locations), never bundles a binary, and never installs one on a developer machine. The minimum supported version is 3.1 (2023; the first release with the `--embed-resources` rename and stable Lua `pandoc.*` module layout the filters rely on); CI tests on the latest release so regressions surface before users see them.

Consequences: a "pandoc missing" state is a first-class state (constitution § 2.6); every surface detects it and points to [pandoc.org/installing](https://pandoc.org/installing.html).

### 3.2 pandoc defaults files — adopt as the profile format

A "profile" in pandoc-forge is exactly a [pandoc defaults file](https://pandoc.org/MANUAL.html#defaults-files): `from`, `to`, `standalone`, `filters`, `variables`, `metadata`, `pdf-engine`, `resource-path` and the rest, in pandoc's own schema, passed with `--defaults`. The alternative, a pandoc-forge configuration language that compiles to flags, was rejected: it would need its own documentation, its own validation and a translation layer that lags pandoc. The one thing a defaults file lacks is descriptive metadata (a human name, a description, which targets it suits). That lives in the file's leading comment block (`# name:`, `# description:`, `# targets:`), which pandoc ignores and the core parses. The file remains valid for plain `pandoc --defaults profile.yaml`. Paths inside bundled profiles use `${.}`, which pandoc resolves relative to the defaults file, so the bundle works from any working directory.

### 3.3 Lua filters — adopt as the primary filter and plugin language

pandoc embeds a Lua interpreter and runs Lua filters in-process with no extra runtime, on every platform pandoc runs on, with the full `pandoc.*` API. Python filters (via Panflute or pandocfilters) need a Python installation and a JSON round trip; shell filters are a security problem. The repo therefore ships Lua only. The library seeds (`include-files`, `admonitions`) take their idea and some shape from [pandoc/lua-filters](https://github.com/pandoc/lua-filters) (MIT), with attribution in each file header; `strip-jekyll-liquid` and `mermaid-passthrough` are fleet-specific. Every filter has a golden test under `tests/golden/`, run with the real pandoc in CI.

### 3.4 Custom readers and writers — adopt as the plugin path for new formats

pandoc 3 lets a Lua script act as a reader (`--from file.lua`) or a writer (`--to file.lua`). That is how a plugin adds a format pandoc does not know (a proprietary wiki dialect, a CMS export) without touching the core. The plugin manifest's `readers` and `writers` entries point at such scripts.

### 3.5 `pandoc server` — adopt later

pandoc can run as an HTTP server (`pandoc server`) that converts JSON requests. For a long-running editor extension this avoids a process spawn per preview render. It is a transport optimisation, not a capability, and it changes the security surface (a listening port). It is a follow-up behind the same core request shape (`FEAT-026`, planned).

### 3.6 pandoc-wasm — defer

[pandoc/pandoc-wasm](https://github.com/pandoc/pandoc-wasm) compiles pandoc to WebAssembly and would give a no-install fallback (VS Code for the Web, a browser demo). Its repository reports no asserted license, so we cannot yet tell whether shipping it is a GPL distribution of pandoc, which would be incompatible with an MIT extension bundle. Deferred until the license is clear (`FEAT-027`, planned).

### 3.7 citeproc — adopt

pandoc's built-in citeproc handles citations and bibliographies in CSL with `--citeproc`, `--bibliography` and `--csl`. The extension exposes those as settings and respects a document's own `bibliography:`/`csl:` front matter (pandoc reads them itself when `--citeproc` is passed; the extension only adds the flag and the configured defaults).

### 3.8 pandoc-crossref — optional, detected, never vendored

pandoc-crossref (GPL-2.0) is the standard for numbered figures, tables and equations. It is a separate binary; vendoring it would import GPL code into the extension. The `doctor` command detects it on `PATH` and the profiles can reference it as an external filter when present; nothing in this repo depends on it.

### 3.9 Panflute — allowed for third parties, not used by the core

Panflute (BSD-3-Clause) is the pleasant Python API for pandoc filters. Third-party plugins may declare Python filters (`kind: python`), which the core runs only when the workspace trusts the plugin (constitution § 2.3). The core itself has no Python dependency.

### 3.10 Typst and LaTeX — adopt both, default Typst

PDF output needs an engine. LaTeX distributions are large and slow to install; Typst (Apache-2.0) is a single binary, fast, and pandoc supports `--pdf-engine=typst` natively. The default PDF engine is `typst`; `pdflatex`, `xelatex`, `lualatex`, `tectonic`, `wkhtmltopdf`, `weasyprint`, `pagedjs-cli`, `prince` and `context` are selectable through the `pdfEngine` setting. Neither engine is installed by this repo; `doctor` reports which ones are present.

### 3.11 pandoc's writers — adopt

reveal.js slides, docx (with `--reference-doc`), EPUB (with `--epub-cover-image`, metadata), HTML5 and LaTeX are pandoc writers; pandoc-forge adds profiles and, in `templates/`, reference documents and templates. Nothing is re-implemented.

### 3.12 Quarto — do not adopt as core; interoperate

Quarto bundles its own pandoc, imposes a project system (`_quarto.yml`, `.qmd`), and its VS Code extension is AGPL-3.0, so none of its editor code may be copied into an MIT extension. Its CLI is GPL-2.0. Adopting it would replace the fleet's existing site generators rather than serve them. Two things are borrowed as *ideas*: the `_extensions/<name>/_extension.yml` layout, which the core reads so a Quarto-style filter directory works here without changes, and the notion of a filter manifest, which became `forge-plugin.yml`. Quarto users stay on Quarto.

### 3.13 vscode-pandoc — build our own, borrow ideas

ChrisChinchilla's extension (MIT) offers "render to docx/html/pdf" with per-format option strings. It has no profiles, no plugins, no preview, no diagnostics, no trust model, and its option strings are shell-ish. We borrowed its command naming (`Pandoc Render`) and its settings idea (`pandoc.<format>OptString` became typed settings here) and built the rest.

### 3.14 Markdown Preview Enhanced — do not adopt

A large, preview-centric extension with its own Markdown parser; pandoc is only one of many export back ends. A fleet standard needs one parser, pandoc's, so the preview here is pandoc-rendered HTML in a CSP-locked webview, not a second parser.

### 3.15 pandoc/actions setup — adopt

[pandoc/actions](https://github.com/pandoc/actions) (MIT) installs a chosen pandoc release on a GitHub runner from the official binaries. CI uses it; the composite Action in `action/` uses it too, so a consuming repo gets pandoc and the CLI in one step.

## 4. What this repo builds

| Component | Why it is not adopted from elsewhere |
| --- | --- |
| Thin TypeScript core (detection, invocation, profile resolution, plugin manifests, diagnostics) | No library wraps pandoc with a trust model, structured stderr parsing and defaults-file profiles |
| Plugin API and manifest (`forge-plugin.yml`, JSON Schema) | Quarto's is coupled to Quarto; pandoc has no manifest concept |
| Fleet profiles | Specific to the fleet's repo types |
| CLI | Thin; exists so CI, the Action and scripts share the core's behaviour |
| GitHub Action | Composite: `pandoc/actions/setup` plus the CLI |
| VS Code extension | No existing extension covers profiles, plugins, preview, diagnostics and trust |

## 5. Open questions

1. pandoc-wasm's license (§ 3.6).
2. Whether `pandoc server` should be the default transport for the extension once it exists (§ 3.5).
3. Whether the hub's documentation framework (DOCS.md) should mandate a profile per repo type or leave it opt-in; a direction question for the Tools bot.

## 6. Sources

- pandoc releases: <https://github.com/jgm/pandoc/releases> (3.14, 2026-11-12)
- pandoc manual, defaults files and Lua filters: <https://pandoc.org/MANUAL.html>, <https://pandoc.org/lua-filters.html>, <https://pandoc.org/custom-readers.html>, <https://pandoc.org/custom-writers.html>
- pandoc/lua-filters (MIT): <https://github.com/pandoc/lua-filters>
- pandoc/pandoc-wasm: <https://github.com/pandoc/pandoc-wasm>
- pandoc-crossref (GPL-2.0): <https://github.com/lierdakil/pandoc-crossref>
- Panflute (BSD-3): <https://github.com/sergiocorreia/panflute>
- Typst (Apache-2.0): <https://github.com/typst/typst>
- Quarto: <https://github.com/quarto-dev/quarto-cli> (GPL-2.0), <https://github.com/quarto-dev/quarto> (AGPL-3.0)
- vscode-pandoc (MIT): <https://github.com/ChrisChinchilla/vscode-pandoc>
- Markdown Preview Enhanced: <https://github.com/shd101wyy/vscode-markdown-preview-enhanced>
- pandoc/actions (MIT): <https://github.com/pandoc/actions>
