# profiles/ — pandoc defaults files for the fleet's repo types

> A profile is a plain [pandoc defaults file](https://pandoc.org/MANUAL.html#defaults-files) plus a comment header pandoc ignores (`# name:`, `# description:`, `# targets:`). No invented configuration language: every file here runs with `pandoc --defaults profiles/<name>.yaml`.

| Profile | For | Writes | Notes |
| --- | --- | --- | --- |
| [`generic`](generic.yaml) | Any document, any format | caller's choice | standalone, MathML math, no TOC |
| [`jekyll-zer0`](jekyll-zer0.yaml) | Jekyll posts and pages (zer0-mistakes, it-journey) | `gfm` with the YAML front matter preserved | `wrap: preserve`, hard line breaks kept for kramdown, Liquid stripped by the bundled filter |
| [`django-docs`](django-docs.yaml) | Django / Sphinx docs | `rst` | `wrap: none`, TOC left to Sphinx |
| [`harness-docs`](harness-docs.yaml) | bamr87 hub docs (one paragraph per line) | `gfm` | `wrap: none`, ATX headings, pipe tables |
| [`slides-revealjs`](slides-revealjs.yaml) | Talks | `revealjs` | `slide-level: 2`, white theme |
| [`print-pdf-typst`](print-pdf-typst.yaml) | Print PDF | PDF via Typst | A4, numbered sections, TOC |

Resolution order in every surface: workspace (`.pandoc-forge/profiles/*.yaml`, then any `*.defaults.yaml` in the workspace), plugin-provided, then these bundled files. A workspace profile with the same name shadows a bundled one.

Paths inside a profile use `${.}` (pandoc expands it to the directory of the defaults file) so the bundle works from any working directory. CI runs every profile through the real pandoc (`tests/golden/profile-*/`) so an invalid key fails the build.

Adding a profile: the file with the three-line header, a row here, and a `tests/golden/profile-<name>/case.yml`.
