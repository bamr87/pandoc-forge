# Pandoc Forge for VS Code

> Convert the current file or selection to any pandoc output, export to docx / PDF / EPUB / HTML / Typst / LaTeX / reveal.js, import docx / HTML / ODT / EPUB into Markdown, batch-convert folders, preview live HTML, pick profiles and Lua filters, see pandoc errors in the Problems panel, and run a doctor when pandoc is missing. Part of [pandoc-forge](https://github.com/bamr87/pandoc-forge).

**pandoc is required and is not installed by the extension.** Install it from <https://pandoc.org/installing.html> (minimum 3.1) or point `pandocForge.pandocPath` at it. PDF export needs an engine: Typst (default, single binary) or a LaTeX distribution.

## Commands (`Pandoc Forge:` in the palette)

| Command | What it does |
| --- | --- |
| Convert Document… | Format picker (from `pandoc --list-output-formats`), writes next to the source or into `outputDirectory` |
| Convert Selection… | Converts the selection; text formats open beside the editor, binary formats ask where to save |
| Export to Word / PDF / EPUB / HTML / Typst / LaTeX / reveal.js Slides | One-step exports; PDF uses `pandocForge.pdfEngine` |
| Import Document to Markdown… | docx, HTML, ODT, EPUB and more → GFM with media extracted to `<name>-media/` |
| Batch Convert Folder… | Explorer context menu on a folder; progress notification with cancel |
| Open Preview | CSP-locked webview, re-rendered on save and after a debounced edit |
| Select Profile… | Workspace `.pandoc-forge/profiles/*.yaml`, any `*.defaults.yaml`, plugin and bundled profiles |
| Select Lua Filters… | Multi-select of bundled, workspace (`.pandoc-forge/filters/*.lua`) and plugin filters |
| Doctor | pandoc path and version, PDF engines, pandoc-crossref, profiles, plugins, trust state |
| Show Output | The exact pandoc command and its output for every run |

The status bar shows `pandoc <version> · <profile>`; click it to switch profile. Editor and explorer context menus carry the common commands under **Pandoc Forge**.

## Settings

| Setting | Default | Meaning |
| --- | --- | --- |
| `pandocForge.pandocPath` | `""` | pandoc executable; empty searches PATH, then common install locations |
| `pandocForge.pdfEngine` | `typst` | `--pdf-engine` for PDF export |
| `pandocForge.defaultProfile` | `""` | Profile used when none is selected |
| `pandocForge.luaFilters` | `[]` | Filters always applied (bundled names or paths) |
| `pandocForge.bibliography` | `[]` | `--bibliography` files (enables citeproc in `auto`) |
| `pandocForge.csl` | `""` | `--csl` style |
| `pandocForge.citeproc` | `auto` | `auto` adds `--citeproc` when a bibliography is configured or the front matter has `bibliography:`/`references:` |
| `pandocForge.outputDirectory` | `""` | Export location; `${workspaceFolder}`, `${fileDirname}`, `${fileBasenameNoExtension}` |
| `pandocForge.extraArgs` | `[]` | Extra pandoc arguments, one per item |
| `pandocForge.preview.debounceMs` | `500` | Edit debounce before the preview re-renders |
| `pandocForge.trustPlugins` | `[]` | Plugin names allowed to run non-Lua filters (trusted workspace only); `*` for all |
| `pandocForge.timeoutMs` | `120000` | Per-run timeout |

## Security

pandoc runs as a child process with an argument vector, never a shell string. In an **untrusted workspace** the extension runs in limited mode: documents still convert, but no Lua filters or plugins run and the workspace cannot set `pandocPath`, `extraArgs`, `luaFilters`, `pdfEngine` or `trustPlugins`. Non-Lua plugin filters (Python, shell) additionally need the plugin's name in `trustPlugins`. The preview webview has a strict Content Security Policy: local resources and `data:` images only, one nonce'd script. Details: [docs/plugin-api.md](https://github.com/bamr87/pandoc-forge/blob/main/docs/plugin-api.md).

## Bundled profiles and filters

Profiles: `generic`, `jekyll-zer0`, `django-docs`, `harness-docs`, `slides-revealjs`, `print-pdf-typst`. Filters: `admonitions`, `include-files`, `mermaid-passthrough`, `strip-jekyll-liquid`. Both are documented in the repository (`profiles/README.md`, `filters/README.md`).

## Install

CI packages a `.vsix` (artifact `pandoc-forge-vsix`); install it with **Extensions: Install from VSIX…**. The extension is not published to the Marketplace.
