# action/ — the pandoc-forge GitHub Action

> A composite action: installs pandoc with [pandoc/actions/setup](https://github.com/pandoc/actions) (MIT), builds the CLI from this repository, and runs it. Feature `FEAT-009` (partial: thin, builds from source on every run; a prebuilt release is a follow-up).

```yaml
- uses: bamr87/pandoc-forge/action@main
  with:
    args: convert README.md --to docx -o README.docx --profile generic
    pandoc-version: ''        # empty = latest release; minimum 3.1
```

| Input | Default | Meaning |
| --- | --- | --- |
| `args` | required | CLI arguments, split on whitespace (`convert`, `batch`, `profiles`, `doctor`) |
| `pandoc-version` | latest | The pandoc release `pandoc/actions/setup` installs |
| `node-version` | `22` | Node.js for the CLI |
| `working-directory` | `.` | Where the CLI runs; its `.pandoc-forge/` is read |

The action never publishes anything and needs only `contents: read`. The exact pandoc command is printed when `args` includes `--verbose`.
