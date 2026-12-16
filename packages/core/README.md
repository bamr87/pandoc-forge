# @pandoc-forge/core

> The thin TypeScript core every pandoc-forge surface is built on: find pandoc, build an argument vector from a conversion request, run it with a timeout and cancellation, parse stderr into diagnostics, resolve profiles (pandoc defaults files) and plugin manifests.

Skeleton only until the MVP PR lands. pandoc is always an external process (`execFile`, never a shell string); nothing here bundles or installs it.
