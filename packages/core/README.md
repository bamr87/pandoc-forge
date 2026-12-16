# @pandoc-forge/core

> The thin TypeScript core every pandoc-forge surface is built on: find pandoc, build an argument vector from a conversion request, run it with a timeout and cancellation, parse stderr into diagnostics, resolve profiles (pandoc defaults files) and plugin manifests.

pandoc is always an external process (`execFile`, never a shell string); nothing here bundles or installs it.

| Module | What |
| --- | --- |
| `detect.ts` | `findPandoc` (setting → PATH → common paths), `parsePandocVersion`, `which`, `PDF_ENGINES`, `detectTools` |
| `args.ts` | `buildArgs(request)` → deterministic argv; refuses non-Lua filters unless trusted; PDF → engine + intermediate format |
| `runner.ts` | `createExecFileRunner()` (timeout, AbortSignal, stdin), `formatCommand` for display |
| `diagnostics.ts` | `parsePandocStderr` → `{severity, message, file, line, column, source}` |
| `profiles.ts` | `resolveProfiles` (workspace, plugin, bundled), `parseProfileHeader`, `findProfile` |
| `plugins.ts` | `forge-plugin.yml` validation (Ajv, `pluginSchema.ts`), `discoverPlugins`, Quarto `_extensions/` interop, `pluginFilters` |
| `convert.ts` | `convert(request, {pandoc, runner, timeoutMs, signal, allowExternalFilters})` → `ConversionResult` |
| `doctor.ts` | `doctor()` and `formatDoctorReport()` |
| `formats.ts` | output/input format lists (with static fallbacks), export targets, extension maps |
| `testing.ts` | `createMockRunner`, `pandocVersionOutput` for consumers' tests (`@pandoc-forge/core/testing`) |

```ts
import { convert, findPandoc } from '@pandoc-forge/core';
const loc = await findPandoc();
if (loc.found) {
  const r = await convert({ input: 'doc.md', to: 'docx', output: 'doc.docx', profile: 'profiles/generic.yaml' }, { pandoc: loc.info });
  for (const d of r.diagnostics) console.error(d.severity, d.message);
}
```
