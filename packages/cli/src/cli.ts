#!/usr/bin/env node
/**
 * pandoc-forge CLI — convert | batch | profiles | doctor, on @pandoc-forge/core.
 * Thin by design: CI, the GitHub Action and scripts share the core's behaviour through it.
 */
import { mkdir, readFile } from 'node:fs/promises';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BATCH_EXTENSIONS,
  convert,
  createExecFileRunner,
  discoverPlugins,
  doctor,
  extensionForFormat,
  findPandoc,
  findProfile,
  formatCommand,
  formatDiagnostic,
  formatDoctorReport,
  frontMatterCitationHints,
  pluginFilters,
  pluginProfileFiles,
  resolveProfiles,
  walkFiles,
} from '@pandoc-forge/core';
import type { ConversionRequest, FilterRef, PandocInfo } from '@pandoc-forge/core';
import { parseCli, USAGE } from './parse.js';
import type { ParsedCli } from './parse.js';

export const EXIT = { ok: 0, failed: 1, usage: 2, noPandoc: 3 } as const;

/** The repo's bundled profiles/ and filters/ (this CLI is run from the repo or the Action). */
export function bundledRoot(): string {
  const env = process.env['PANDOC_FORGE_HOME'];
  if (env) return env;
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
}

async function locatePandoc(cli: ParsedCli): Promise<PandocInfo | undefined> {
  const loc = await findPandoc({ configuredPath: cli.pandoc });
  if (!loc.found) {
    console.error(`pandoc-forge: ${loc.reason}`);
    console.error(loc.installHelp);
    return undefined;
  }
  return loc.info;
}

async function collectFilters(cli: ParsedCli, workspace: string): Promise<FilterRef[]> {
  const refs: FilterRef[] = [];
  const bundledFilters = path.join(bundledRoot(), 'filters');
  for (const f of cli.filters) {
    const candidates = [f, path.resolve(f), path.join(bundledFilters, f), path.join(bundledFilters, `${f}.lua`)];
    let chosen = f;
    for (const c of candidates) {
      try {
        await readFile(c);
        chosen = c;
        break;
      } catch {
        /* try the next candidate */
      }
    }
    const kind = chosen.endsWith('.lua') ? 'lua' : chosen.endsWith('.py') ? 'python' : chosen.endsWith('.sh') ? 'shell' : 'json';
    refs.push({ path: chosen, kind, name: path.basename(chosen), source: 'setting', trusted: cli.trust });
  }
  if (cli.plugins) {
    const plugins = await discoverPlugins({ workspaceRoots: [workspace], workspaceTrusted: cli.trust, trustedPlugins: cli.trust ? ['*'] : [] });
    for (const p of plugins) refs.push(...pluginFilters(p));
  }
  return refs;
}

async function resolveProfilePath(cli: ParsedCli, workspace: string): Promise<string | undefined> {
  if (!cli.profile) return undefined;
  const plugins = cli.plugins ? await discoverPlugins({ workspaceRoots: [workspace] }) : [];
  const { profiles } = await resolveProfiles({ workspaceRoots: [workspace], bundledDir: path.join(bundledRoot(), 'profiles'), pluginFiles: plugins.flatMap(pluginProfileFiles) });
  const p = findProfile(profiles, cli.profile);
  if (!p) throw new Error(`profile "${cli.profile}" not found (known: ${profiles.map((x) => x.name).join(', ') || 'none'})`);
  return p.path;
}

async function convertOne(cli: ParsedCli, pandoc: PandocInfo, input: string, output: string | undefined, profile: string | undefined, filters: FilterRef[]): Promise<boolean> {
  let citeproc = cli.citeproc === true;
  if (cli.citeproc === undefined) {
    if (cli.bibliography.length) citeproc = true;
    else {
      try {
        const hints = frontMatterCitationHints(await readFile(input, 'utf8'));
        citeproc = hints.hasBibliography || hints.hasReferences;
      } catch {
        citeproc = false;
      }
    }
  }
  const req: ConversionRequest = {
    input,
    from: cli.from,
    to: cli.to ?? 'html',
    output,
    profile,
    filters,
    bibliography: cli.bibliography,
    csl: cli.csl,
    citeproc,
    engine: cli.engine,
    standalone: cli.standalone,
    extraArgs: cli.extraArgs,
  };
  const result = await convert(req, { pandoc, runner: createExecFileRunner(), allowExternalFilters: cli.trust, timeoutMs: cli.timeoutMs });
  if (cli.verbose) console.error(`$ ${formatCommand(result.command)}`);
  for (const d of result.diagnostics) console.error(formatDiagnostic(d));
  if (result.ok && !output && result.output !== undefined) process.stdout.write(result.output);
  if (result.ok && output && cli.verbose) console.error(`wrote ${result.outputPath ?? output}`);
  return result.ok;
}

export async function main(argv: string[]): Promise<number> {
  let cli: ParsedCli;
  try {
    cli = parseCli(argv);
  } catch (e) {
    console.error(`pandoc-forge: ${e instanceof Error ? e.message : String(e)}`);
    console.error(USAGE);
    return EXIT.usage;
  }
  if (cli.help || !cli.command) {
    console.log(USAGE);
    return cli.command ? EXIT.ok : EXIT.usage;
  }
  const workspace = path.resolve(cli.workspace ?? process.cwd());

  if (cli.command === 'doctor') {
    const report = await doctor({
      configuredPath: cli.pandoc,
      profiles: { workspaceRoots: [workspace], bundledDir: path.join(bundledRoot(), 'profiles') },
      plugins: { workspaceRoots: [workspace], workspaceTrusted: cli.trust, trustedPlugins: cli.trust ? ['*'] : [] },
      workspaceTrusted: cli.trust,
      bundledFilters: (await walkFiles(path.join(bundledRoot(), 'filters'), { match: (f) => f.endsWith('.lua'), maxDepth: 1 })).map((f) => path.basename(f, '.lua')),
    });
    if (cli.json) console.log(JSON.stringify(report, null, 2));
    else console.log(formatDoctorReport(report));
    return report.pandoc.found ? EXIT.ok : EXIT.noPandoc;
  }

  if (cli.command === 'profiles') {
    const plugins = cli.plugins ? await discoverPlugins({ workspaceRoots: [workspace] }) : [];
    const { profiles, errors } = await resolveProfiles({ workspaceRoots: [workspace], bundledDir: path.join(bundledRoot(), 'profiles'), pluginFiles: plugins.flatMap(pluginProfileFiles) });
    if (cli.json) console.log(JSON.stringify({ profiles, errors }, null, 2));
    else {
      for (const p of profiles) console.log(`${p.name.padEnd(20)} ${p.source.padEnd(9)} ${(p.to ?? '-').padEnd(10)} ${p.description ?? ''}\n${' '.repeat(21)}${p.path}`);
      for (const e of errors) console.error(`! ${e.file}: ${e.error}`);
    }
    return EXIT.ok;
  }

  const pandoc = await locatePandoc(cli);
  if (!pandoc) return EXIT.noPandoc;
  let profile: string | undefined;
  try {
    profile = await resolveProfilePath(cli, workspace);
  } catch (e) {
    console.error(`pandoc-forge: ${e instanceof Error ? e.message : String(e)}`);
    return EXIT.usage;
  }
  const filters = await collectFilters(cli, workspace);

  if (cli.command === 'convert') {
    const input = cli.positionals[0];
    if (!input) {
      console.error('pandoc-forge convert: an input file is required');
      return EXIT.usage;
    }
    if (!cli.to && !cli.output) {
      console.error('pandoc-forge convert: give --to <format> or -o <file>');
      return EXIT.usage;
    }
    const to = cli.to ?? (cli.output ? path.extname(cli.output).replace(/^\./, '') : 'html');
    const ok = await convertOne({ ...cli, to }, pandoc, path.resolve(input), cli.output ? path.resolve(cli.output) : undefined, profile, filters);
    return ok ? EXIT.ok : EXIT.failed;
  }

  if (cli.command === 'batch') {
    const dir = cli.positionals[0];
    if (!dir || !cli.to) {
      console.error('pandoc-forge batch: a directory and --to <format> are required');
      return EXIT.usage;
    }
    const exts = cli.ext.length ? cli.ext.map((e) => (e.startsWith('.') ? e : `.${e}`)) : BATCH_EXTENSIONS;
    const files = await walkFiles(path.resolve(dir), { match: (f) => exts.includes(path.extname(f).toLowerCase()) });
    const outDir = cli.outDir ? path.resolve(cli.outDir) : undefined;
    let failed = 0;
    for (const f of files) {
      const rel = path.relative(path.resolve(dir), f);
      const out = path.join(outDir ?? path.dirname(f), outDir ? rel.replace(/\.[^.]+$/, extensionForFormat(cli.to)) : path.basename(f).replace(/\.[^.]+$/, extensionForFormat(cli.to)));
      await mkdir(path.dirname(out), { recursive: true });
      console.error(`${rel} → ${path.relative(process.cwd(), out)}`);
      if (!(await convertOne(cli, pandoc, f, out, profile, filters))) failed++;
    }
    console.error(`${files.length - failed}/${files.length} converted${failed ? `, ${failed} failed` : ''}`);
    return failed ? EXIT.failed : EXIT.ok;
  }

  console.error(USAGE);
  return EXIT.usage;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    (e: unknown) => {
      console.error(`pandoc-forge: ${e instanceof Error ? e.stack ?? e.message : String(e)}`);
      process.exitCode = EXIT.failed;
    },
  );
}
