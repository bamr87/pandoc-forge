import * as vscode from 'vscode';

export type CiteprocMode = 'auto' | 'always' | 'never';

export interface ForgeConfig {
  pandocPath: string;
  pdfEngine: string;
  defaultProfile: string;
  luaFilters: string[];
  bibliography: string[];
  csl: string;
  citeproc: CiteprocMode;
  outputDirectory: string;
  extraArgs: string[];
  previewDebounceMs: number;
  trustPlugins: string[];
  timeoutMs: number;
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length > 0) : []);
const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d);
const num = (v: unknown, d: number, min: number): number => (typeof v === 'number' && Number.isFinite(v) && v >= min ? v : d);

/** Typed, validated view of the `pandocForge.*` settings for a scope (restricted ones are user-level in untrusted workspaces). */
export function readConfig(scope?: vscode.ConfigurationScope): ForgeConfig {
  const c = vscode.workspace.getConfiguration('pandocForge', scope);
  const citeproc = str(c.get('citeproc'), 'auto');
  return {
    pandocPath: str(c.get('pandocPath')).trim(),
    pdfEngine: str(c.get('pdfEngine'), 'typst').trim() || 'typst',
    defaultProfile: str(c.get('defaultProfile')).trim(),
    luaFilters: strings(c.get('luaFilters')),
    bibliography: strings(c.get('bibliography')),
    csl: str(c.get('csl')).trim(),
    citeproc: citeproc === 'always' || citeproc === 'never' ? citeproc : 'auto',
    outputDirectory: str(c.get('outputDirectory')).trim(),
    extraArgs: strings(c.get('extraArgs')),
    previewDebounceMs: num(c.get('preview.debounceMs'), 500, 50),
    trustPlugins: strings(c.get('trustPlugins')),
    timeoutMs: num(c.get('timeoutMs'), 120_000, 1000),
  };
}
