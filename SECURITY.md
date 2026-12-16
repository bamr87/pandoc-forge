# Security Policy

> pandoc-forge runs pandoc as an external process on files you choose. The security boundary is the plugin and filter trust model described in [docs/plugin-api.md](docs/plugin-api.md) and constitution § 2.

## Supported versions

| Version | Supported |
| --- | --- |
| The latest release (or the `main` branch while no release has been cut) | ✅ |
| Anything older | ❌ |

Security fixes ship as patch releases.

## Reporting a vulnerability

**Do not open a public issue.** Report privately through GitHub's [private vulnerability reporting](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing-information-about-vulnerabilities/privately-reporting-a-security-vulnerability) on this repository (**Security → Report a vulnerability**), or email **amr.abdel@gmail.com**.

Please include the version or commit, what an attacker can do, and the steps to reproduce.

## Response window

You will get an acknowledgement **within 7 days**. We then agree a fix timeline with you, and credit you in the advisory unless you ask us not to.

## What counts

In scope: anything that lets a document, profile, plugin manifest or workspace setting run code the user did not approve (for example a plugin whose non-Lua filter runs without the workspace being trusted, an argument injection through `extraArgs`, or a preview webview that loads remote content). Out of scope: vulnerabilities in pandoc itself (report those to [jgm/pandoc](https://github.com/jgm/pandoc/security)) and in PDF engines (Typst, LaTeX).
