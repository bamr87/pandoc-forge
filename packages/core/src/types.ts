/**
 * Shared types for @pandoc-forge/core.
 *
 * The core never runs a shell: every invocation is an argument vector handed to a
 * {@link PandocRunner}. Everything a surface (CLI, VS Code, Action) needs flows
 * through these shapes so behaviour is identical everywhere.
 */

export type Severity = 'error' | 'warning' | 'info';

/** One structured message parsed from pandoc's stderr (or produced by the core itself). */
export interface Diagnostic {
  severity: Severity;
  message: string;
  /** File pandoc named, when it did (relative to the working directory it ran in). */
  file?: string;
  /** 1-based line, when pandoc reported one. */
  line?: number;
  /** 1-based column, when pandoc reported one. */
  column?: number;
  /** Who produced it. */
  source: 'pandoc' | 'pandoc-forge' | 'filter' | 'pdf-engine' | 'citeproc';
  /** The raw stderr text the diagnostic was parsed from. */
  raw: string;
}

export type FilterKind = 'lua' | 'json' | 'python' | 'shell';

/** A filter the request wants applied, with where it came from and whether it may run. */
export interface FilterRef {
  /** Absolute path (or a bare command name for `json` filters on PATH). */
  path: string;
  kind: FilterKind;
  /** Human name; defaults to the file name. */
  name?: string;
  source?: 'bundled' | 'workspace' | 'plugin' | 'setting';
  /** Non-Lua filters run only when this is true. Lua filters run in pandoc's own interpreter. */
  trusted?: boolean;
}

/** The one request shape every surface builds. */
export interface ConversionRequest {
  /** Input file path. Omit when `inputText` is given (then pandoc reads stdin). */
  input?: string;
  /** Text to feed pandoc on stdin (a selection, a preview render). */
  inputText?: string;
  /** Pandoc reader, optionally with extensions (`markdown+smart`). Omitted: pandoc infers from the extension. */
  from?: string;
  /** Pandoc writer, or `pdf`. */
  to: string;
  /** Output file. Omitted: the core captures stdout. Required for `pdf`. */
  output?: string;
  /** Path to a pandoc defaults file (an already resolved profile). */
  profile?: string;
  filters?: FilterRef[];
  bibliography?: string[];
  csl?: string;
  /** Pass `--citeproc`. */
  citeproc?: boolean;
  /** PDF engine (`typst`, `pdflatex`, `xelatex`, `lualatex`, `tectonic`, `wkhtmltopdf`, `weasyprint`, `prince`, `context`, `pagedjs-cli`, `pdfroff`). */
  engine?: string;
  /** Appended verbatim after everything the core generates (user settings; never from a document). */
  extraArgs?: string[];
  standalone?: boolean;
  /** `--extract-media=DIR`. */
  extractMedia?: string;
  resourcePath?: string[];
  /** `--metadata key=value`, emitted in sorted key order. */
  metadata?: Record<string, string>;
  /** `--variable key=value`, emitted in sorted key order. */
  variables?: Record<string, string>;
  /** Working directory for pandoc (relative paths in the document resolve here). */
  cwd?: string;
}

export interface RunOptions {
  cwd?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
  /** Text written to the child's stdin, then closed. */
  stdin?: string;
  env?: Record<string, string | undefined>;
  maxBufferBytes?: number;
}

export interface RunResult {
  exitCode: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  cancelled: boolean;
  durationMs: number;
  /** `[file, ...args]` exactly as executed. */
  command: string[];
  /** Set when the process could not be spawned at all (ENOENT, EACCES). */
  spawnError?: string;
}

/** Runs an executable with an argument vector. The real one wraps `execFile`; tests use a mock. */
export interface PandocRunner {
  run(file: string, args: string[], options?: RunOptions): Promise<RunResult>;
}

export interface PandocInfo {
  path: string;
  version: string;
  versionParts: number[];
  /** `version >= MIN_PANDOC_VERSION`. */
  supported: boolean;
  minVersion: string;
  dataDir?: string;
  scriptingEngine?: string;
  source: 'setting' | 'path' | 'common';
}

export type PandocLocation =
  | { found: true; info: PandocInfo }
  | { found: false; searched: string[]; reason: string; installHelp: string };

/** A profile is a pandoc defaults file plus the metadata in its comment header. */
export interface Profile {
  name: string;
  description?: string;
  /** Output formats this profile suits (`docx`, `html`, …), from the header. */
  targets?: string[];
  path: string;
  source: 'bundled' | 'workspace' | 'plugin';
  /** `to:` from the defaults body, when set. */
  to?: string;
  /** `from:` from the defaults body, when set. */
  from?: string;
  /** The parsed defaults body (pandoc's schema, untouched). */
  defaults: Record<string, unknown>;
}

export interface PluginFilter {
  name: string;
  path: string;
  kind?: FilterKind;
  description?: string;
}

export interface PluginFormat {
  name: string;
  path: string;
  description?: string;
}

export interface PluginCapabilities {
  /** May this plugin run non-Lua filters (needs workspace trust too)? Default false. */
  exec?: boolean;
  /** Declares that a filter reaches the network. Informational; shown by doctor. Default false. */
  network?: boolean;
}

/** `forge-plugin.yml`, apiVersion 1. The JSON Schema in plugins/schema/ is the source of truth. */
export interface PluginManifest {
  name: string;
  version: string;
  apiVersion: 1;
  description?: string;
  homepage?: string;
  license?: string;
  filters?: PluginFilter[];
  profiles?: string[];
  templates?: string[];
  readers?: PluginFormat[];
  writers?: PluginFormat[];
  capabilities?: PluginCapabilities;
}

export interface LoadedPlugin {
  manifest: PluginManifest;
  /** Absolute plugin directory. */
  dir: string;
  manifestPath: string;
  source: 'workspace' | 'quarto' | 'bundled';
  /** Whether the workspace trusts this plugin (controls non-Lua filters). */
  trusted: boolean;
  /** Validation problems; a plugin with errors contributes nothing. */
  errors: string[];
}

export interface ConversionResult {
  ok: boolean;
  diagnostics: Diagnostic[];
  /** Captured stdout when no `output` file was requested. */
  output?: string;
  outputPath?: string;
  command: string[];
  durationMs: number;
  cancelled: boolean;
  timedOut: boolean;
  exitCode: number | null;
}
