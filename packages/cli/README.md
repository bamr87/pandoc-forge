# @pandoc-forge/cli (`pandoc-forge`)

> `pandoc-forge convert | batch | profiles | doctor` on `@pandoc-forge/core`. Thin by design: CI, the GitHub Action and scripts share the core's behaviour through it.

```bash
npm run cli -- doctor
npm run cli -- profiles
npm run cli -- convert README.md --to docx -o README.docx --profile generic
npm run cli -- convert post.md --to html -F admonitions -F mermaid-passthrough -- --toc
npm run cli -- batch docs --to html --out-dir build --ext md,rst --profile harness-docs
```

Exit codes: 0 ok · 1 conversion failed · 2 usage · 3 pandoc not found. `--trust` allows non-Lua plugin filters (you trust the workspace); `--no-plugins` ignores `.pandoc-forge/plugins` and `_extensions`. Bundled profiles and filters are found relative to the repository (`PANDOC_FORGE_HOME` overrides).
