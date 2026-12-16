# plugins/ — the plugin contract and examples

> The `forge-plugin.yml` JSON Schema (apiVersion 1) and example plugins. The contract is explained in [docs/plugin-api.md](../docs/plugin-api.md).

| Path | What |
| --- | --- |
| [`schema/forge-plugin.schema.json`](schema/forge-plugin.schema.json) | The source of truth. `packages/core/src/pluginSchema.ts` is a generated copy; a unit test keeps them identical. |
| [`examples/fleet-callouts/`](examples/fleet-callouts/) | A complete, valid plugin: one Lua filter and one profile. Copy it into `.pandoc-forge/plugins/` of any workspace to try it. |

Plugins installed in a workspace live under `<workspace>/.pandoc-forge/plugins/<name>/`; Quarto-style `_extensions/<name>/_extension.yml` directories are read too (Lua filters only).
