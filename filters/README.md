# filters/ — the Lua filter library

> Lua only, in-process in pandoc, no extra runtime. Each filter has a golden test under [`tests/golden/`](../tests/golden/) that runs with the real pandoc in CI. Seeded ideas from [pandoc/lua-filters](https://github.com/pandoc/lua-filters) (MIT) keep their attribution in the file header.

| Filter | What it does | Golden test |
| --- | --- | --- |
| [`strip-jekyll-liquid.lua`](strip-jekyll-liquid.lua) | Removes `{% … %}` tags and `{{ … }}` output so a Jekyll post exports cleanly; `liquid: keep` metadata makes it a no-op | `tests/golden/strip-jekyll-liquid/` |
| [`include-files.lua`](include-files.lua) | A ```` ```{.include} ```` code block lists files to parse and splice in, with `shift-heading-level-by` and `format` | `tests/golden/include-files/` |
| [`admonitions.lua`](admonitions.lua) | `> [!NOTE]` blockquotes and `::: warning` fenced divs become one `callout` div structure with a title | `tests/golden/admonitions/` |
| [`mermaid-passthrough.lua`](mermaid-passthrough.lua) | ```` ```mermaid ```` → `<pre class="mermaid">` for HTML-family writers; unchanged elsewhere | `tests/golden/mermaid-passthrough/` |

Use one directly: `pandoc input.md --lua-filter filters/admonitions.lua -t html`. In the extension pick them with **Pandoc Forge: Select Lua Filters**; on the CLI pass `--filter filters/<name>.lua`.

Adding a filter: the file with a header comment (purpose, attribution, license), a row here, and a `tests/golden/<name>/` case (`case.yml`, `input.md`, `expected.<ext>`). Filters that read files (`include-files`) read what the document names; that is why a filter from an untrusted plugin never runs.
