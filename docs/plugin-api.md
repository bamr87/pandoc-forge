# Plugin API — `forge-plugin.yml`, apiVersion 1

> How a third party contributes filters, profiles, templates, readers and writers to every pandoc-forge surface at once, and what the trust model lets run. The JSON Schema in [`plugins/schema/forge-plugin.schema.json`](../plugins/schema/forge-plugin.schema.json) is the source of truth; this page explains it. Feature ids `FEAT-006`, `FEAT-025`; requirements FR5, FR12, FR14, NFR1.

## 1. What a plugin is

A plugin is a directory with a `forge-plugin.yml` at its root. Everything it contributes is a file inside that directory, referenced by a relative path. There is no code hook, no JavaScript, no install step: pandoc-forge reads the manifest, validates it, checks every path, and then passes the Lua filters, defaults files and templates to pandoc exactly as a user could by hand.

```
.pandoc-forge/plugins/fleet-callouts/
├── forge-plugin.yml
├── filters/callouts.lua
└── profiles/callouts.yaml
```

```yaml
# forge-plugin.yml
name: fleet-callouts            # ^[a-z0-9][a-z0-9-]{0,63}$ — unique among installed plugins
version: 1.0.0                  # semver
apiVersion: 1                   # the only value that exists
description: Callout boxes for fleet docs
license: MIT
filters:
  - name: callouts              # ^[a-z0-9][a-z0-9-]{0,63}$
    path: filters/callouts.lua  # relative, inside the plugin dir
    kind: lua                   # lua (default) | json | python | shell
    description: GitHub alerts and fenced divs → callout divs
profiles:
  - profiles/callouts.yaml      # pandoc defaults files
templates:
  - templates/callouts.html     # pandoc templates or reference docs
readers: []                     # Lua custom readers: { name, path: *.lua }
writers: []                     # Lua custom writers: { name, path: *.lua }
capabilities:
  exec: false                   # must be true to declare any non-Lua filter
  network: false                # informational: a filter reaches the network
```

## 2. Where plugins are found

| Location | Source | Notes |
| --- | --- | --- |
| `<workspace>/.pandoc-forge/plugins/<name>/forge-plugin.yml` | `workspace` | The primary location. One directory per plugin. |
| `<workspace>/_extensions/<name>/_extension.yml` | `quarto` | Quarto-style layout read for interoperability: only `contributes.filters` entries ending in `.lua` are used; everything else is ignored and reported. Quarto's own code is never copied. |
| Extra directories a surface passes (settings, bundled) | `workspace` | The extension and CLI may add directories; same manifest, same rules. |

Discovery is deterministic: directories are visited in sorted order and a directory is loaded once.

## 3. Validation

Every manifest is validated against the schema with [Ajv](https://ajv.js.org) in strict mode. On top of the schema the loader checks:

- every `path` resolves **inside** the plugin directory (no absolute paths, no drive letters, no `..` segment that escapes) and the file exists;
- a manifest that declares any filter whose `kind` is not `lua` also declares `capabilities.exec: true`;
- `apiVersion` is exactly `1`.

A plugin with any error **contributes nothing**: its filters, profiles and templates are not offered, and the errors are shown by `Pandoc Forge: Doctor` and `pandoc-forge doctor`.

## 4. Trust model

| Filter kind | Runs when |
| --- | --- |
| `lua` | Always. Lua filters run inside pandoc's own interpreter; they can read files the document names (as pandoc itself can) but spawn nothing. |
| `json`, `python`, `shell` | Only when **all** of: the workspace is trusted (VS Code workspace trust; `--trust` on the CLI), the plugin's name is in `pandocForge.trustPlugins` (or that setting contains `*`), and the manifest declares `capabilities.exec: true`. Otherwise the filter is **refused**, the conversion still runs without it, and a warning diagnostic says why. |

In an untrusted VS Code workspace no filter and no plugin runs at all, and the `pandocPath`, `extraArgs`, `luaFilters`, `pdfEngine` and `trustPlugins` settings fall back to their user-level values (the workspace cannot set them). Constitution § 2.2–2.3 make this an invariant.

## 5. What each contribution does

- **filters** appear in the filter picker (`plugin-name/filter-name`) and in `pandoc-forge --filter`. Lua filters are passed with `--lua-filter`; trusted external filters with `--filter`.
- **profiles** appear in the profile picker with source `plugin`, after workspace profiles and before bundled ones. They are plain pandoc defaults files; see [`profiles/README.md`](../profiles/README.md) for the comment header.
- **templates** are files a profile may reference with `template:` or `reference-doc:` using `${.}` relative paths inside the plugin.
- **readers / writers** are Lua custom readers and writers (`pandoc -f reader.lua`, `-t writer.lua`). They appear as additional formats named after `name`.

## 6. Versioning

`apiVersion` changes only through a constitution amendment (constitution § 6). Within apiVersion 1, new optional keys may be added to the schema in a minor release; existing keys never change meaning. A manifest written today keeps validating.

## 7. Writing a plugin

1. Create the directory under `.pandoc-forge/plugins/` and the manifest above.
2. Put the Lua filter next to it; test it with plain pandoc: `pandoc in.md --lua-filter filters/callouts.lua -t html`.
3. Run `pandoc-forge doctor` (or **Pandoc Forge: Doctor**) and confirm the plugin lists with no errors.
4. If you must ship a Python filter (Panflute is fine), set `kind: python` and `capabilities.exec: true`, document why, and tell users to add the plugin name to `pandocForge.trustPlugins`.

The example plugin [`plugins/examples/fleet-callouts/`](../plugins/examples/fleet-callouts/) is a complete, valid manifest.
