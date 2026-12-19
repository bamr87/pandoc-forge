import { access, constants } from 'node:fs/promises';
import { homedir as osHomedir } from 'node:os';
import * as path from 'node:path';
import { createExecFileRunner } from './runner.js';
import type { PandocInfo, PandocLocation, PandocRunner } from './types.js';
import { INSTALL_HELP, MIN_PANDOC_VERSION, isSupportedVersion, parseVersionParts } from './version.js';

export interface DetectOptions {
  /** An explicit setting (`pandocForge.pandocPath`, `--pandoc`). Tried first, and only it when absolute. */
  configuredPath?: string;
  env?: NodeJS.ProcessEnv;
  platform?: NodeJS.Platform;
  homedir?: string;
  /** Existence check, injectable for tests. */
  exists?: (p: string) => Promise<boolean>;
  runner?: PandocRunner;
  minVersion?: string;
}

async function fsExists(p: string): Promise<boolean> {
  try {
    await access(p, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

/** Well-known install locations, in the order they are tried after PATH. */
export function commonPandocPaths(platform: NodeJS.Platform, home: string, env: NodeJS.ProcessEnv = {}): string[] {
  const P = platform === 'win32' ? path.win32 : path.posix;
  if (platform === 'win32') {
    const programFiles = env['ProgramFiles'] ?? 'C:\\Program Files';
    const localAppData = env['LOCALAPPDATA'] ?? P.join(home, 'AppData', 'Local');
    const choco = env['ChocolateyInstall'] ?? 'C:\\ProgramData\\chocolatey';
    return [
      P.join(programFiles, 'Pandoc', 'pandoc.exe'),
      P.join(localAppData, 'Pandoc', 'pandoc.exe'),
      P.join(choco, 'bin', 'pandoc.exe'),
      P.join(home, 'scoop', 'shims', 'pandoc.exe'),
    ];
  }
  if (platform === 'darwin') {
    return [
      '/opt/homebrew/bin/pandoc',
      '/usr/local/bin/pandoc',
      '/opt/local/bin/pandoc',
      P.join(home, '.local', 'bin', 'pandoc'),
      P.join(home, '.cabal', 'bin', 'pandoc'),
      P.join(home, '.nix-profile', 'bin', 'pandoc'),
    ];
  }
  return [
    '/usr/bin/pandoc',
    '/usr/local/bin/pandoc',
    P.join(home, '.local', 'bin', 'pandoc'),
    '/home/linuxbrew/.linuxbrew/bin/pandoc',
    '/snap/bin/pandoc',
    P.join(home, '.cabal', 'bin', 'pandoc'),
    P.join(home, '.nix-profile', 'bin', 'pandoc'),
  ];
}

/** Resolve a bare command name against PATH (and PATHEXT on Windows). */
export async function which(
  name: string,
  opts: { env?: NodeJS.ProcessEnv; platform?: NodeJS.Platform; exists?: (p: string) => Promise<boolean> } = {},
): Promise<string | undefined> {
  const env = opts.env ?? process.env;
  const platform = opts.platform ?? process.platform;
  const exists = opts.exists ?? fsExists;
  const P = platform === 'win32' ? path.win32 : path.posix;
  const dirs = (env['PATH'] ?? env['Path'] ?? '').split(platform === 'win32' ? ';' : ':').filter(Boolean);
  const exts = platform === 'win32' ? (env['PATHEXT'] ?? '.EXE;.CMD;.BAT').split(';').map((e) => e.toLowerCase()) : [''];
  for (const dir of dirs) {
    for (const ext of exts) {
      const candidate = P.join(dir, name + (name.toLowerCase().endsWith(ext) ? '' : ext));
      if (await exists(candidate)) return candidate;
    }
  }
  return undefined;
}

/** Parse `pandoc --version` output. */
export function parsePandocVersion(stdout: string): { version: string; parts: number[]; dataDir?: string; scriptingEngine?: string } | undefined {
  const m = /^pandoc(?:\.exe)?\s+v?(\d+(?:\.\d+)*)/m.exec(stdout);
  if (!m?.[1]) return undefined;
  const dataDir = /^User data directory:\s*(.+)$/m.exec(stdout)?.[1]?.trim();
  const scriptingEngine = /^Scripting engine:\s*(.+)$/m.exec(stdout)?.[1]?.trim();
  return { version: m[1], parts: parseVersionParts(m[1]), dataDir, scriptingEngine };
}

/**
 * Find pandoc: the configured path, then PATH, then common install locations.
 * Never throws: a missing pandoc is a `{ found: false }` result with install help.
 */
export async function findPandoc(opts: DetectOptions = {}): Promise<PandocLocation> {
  const env = opts.env ?? process.env;
  const platform = opts.platform ?? process.platform;
  const home = opts.homedir ?? osHomedir();
  const exists = opts.exists ?? fsExists;
  const runner = opts.runner ?? createExecFileRunner();
  const minVersion = opts.minVersion ?? MIN_PANDOC_VERSION;
  const searched: string[] = [];
  const candidates: Array<{ path: string; source: PandocInfo['source'] }> = [];

  const configured = opts.configuredPath?.trim();
  if (configured) {
    if (path.isAbsolute(configured) || configured.includes(path.sep) || configured.includes('/')) {
      candidates.push({ path: configured, source: 'setting' });
    } else {
      const resolved = await which(configured, { env, platform, exists });
      candidates.push({ path: resolved ?? configured, source: 'setting' });
    }
  }
  const onPath = await which('pandoc', { env, platform, exists });
  if (onPath) candidates.push({ path: onPath, source: 'path' });
  for (const p of commonPandocPaths(platform, home, env)) {
    if (!candidates.some((c) => c.path === p) && (await exists(p))) candidates.push({ path: p, source: 'common' });
  }

  let unsupported: PandocInfo | undefined;
  for (const c of candidates) {
    searched.push(c.path);
    const result = await runner.run(c.path, ['--version'], { timeoutMs: 15_000 });
    if (result.spawnError || result.exitCode !== 0) continue;
    const parsed = parsePandocVersion(result.stdout);
    if (!parsed) continue;
    const info: PandocInfo = {
      path: c.path,
      version: parsed.version,
      versionParts: parsed.parts,
      supported: isSupportedVersion(parsed.version, minVersion),
      minVersion,
      dataDir: parsed.dataDir,
      scriptingEngine: parsed.scriptingEngine,
      source: c.source,
    };
    if (info.supported) return { found: true, info };
    unsupported ??= info;
  }
  if (unsupported) {
    return {
      found: false,
      searched,
      reason: `pandoc ${unsupported.version} at ${unsupported.path} is older than the minimum supported ${minVersion}.`,
      installHelp: `Upgrade pandoc to ${minVersion} or newer: https://pandoc.org/installing.html`,
    };
  }
  return {
    found: false,
    searched,
    reason: configured
      ? `No working pandoc at the configured path "${configured}", on PATH, or in common install locations.`
      : 'No working pandoc on PATH or in common install locations.',
    installHelp: INSTALL_HELP,
  };
}

/** The PDF engines pandoc knows, with the intermediate format each one consumes. */
export const PDF_ENGINES: Record<string, string> = {
  typst: 'typst',
  pdflatex: 'latex',
  xelatex: 'latex',
  lualatex: 'latex',
  latexmk: 'latex',
  tectonic: 'latex',
  context: 'context',
  wkhtmltopdf: 'html',
  weasyprint: 'html',
  prince: 'html',
  'pagedjs-cli': 'html',
  pdfroff: 'ms',
};

/** Which PDF engines and optional tools are on PATH. */
export async function detectTools(
  names: string[],
  opts: { env?: NodeJS.ProcessEnv; platform?: NodeJS.Platform; exists?: (p: string) => Promise<boolean> } = {},
): Promise<Record<string, string | undefined>> {
  const out: Record<string, string | undefined> = {};
  for (const n of names) out[n] = await which(n, opts);
  return out;
}
