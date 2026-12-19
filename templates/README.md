# templates/ — pandoc templates and reference documents

> Pandoc templates (`*.html`, `*.latex`, `*.typst`) and reference documents (`reference.docx`, `reference.odt`, `reference.pptx`) the profiles point at with `template:` and `reference-doc:`.

Empty in the MVP (feature `FEAT-028`, planned). Until a template lands here, profiles use pandoc's built-in templates (`pandoc -D html` prints one to start from). A reference docx is produced with `pandoc -o custom-reference.docx --print-default-data-file reference.docx` and then styled in Word.

Plugins contribute templates through the `templates:` list in `forge-plugin.yml` ([docs/plugin-api.md](../docs/plugin-api.md)).
