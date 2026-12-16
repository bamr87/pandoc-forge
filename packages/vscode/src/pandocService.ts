import { readFile } from 'node:fs/promises';
import * as path from 'node:path';
import {
  convert,
  createExecFileRunner,
  discoverPlugins,
  doctor,
  findPandoc,
  findProfile,
  formatCommand,
  formatDiagnostic,
  formatDoctorReport,
  frontMatterCitationHints,
  listOutputFormats,
  pluginFilters,
  pluginProfileFiles,
  resolveProfiles,
  walkFiles,
} from '@pandoc-forge/core';
import type {
  ConversionRequest,
  ConversionResult,
  DoctorReport,
  FilterRef,
  LoadedPlugin,
  PandocInfo,
  PandocLocation,
  PandocRunner,
  Profile,
  ResolvedProfiles,
} from '@pandoc-forge/core';
import * as vscode from 'vscode';
import { readConfig } from './config.js';
import type { ForgeConfig } from './config.js';
import { publishDiagnostics } from './diagnostics.js';
import { isWorkspaceTrusted, LIMITED_MODE_MESSAGE } from './trust.js';

const STATE_PROFILE = 'pandocForge.activeProfile';
const STATE_FILTERS = 'pandocForge.activeFilters';

export interface ServiceOptions {
  runner?: PandocRunner;
  /** Where bundled profiles/ and filters/ live (defaults to `<extension>/bundled`). */
  bundledRoot?: string;
}

export interface RunOptions {
  /** The document the diagnostics belong to. */
  document?: vscode.TextDocument;
  uri?: vscode.Uri;
  token?: vscode.CancellationToken;
  signal?: AbortSignal;
  /** Do not write to the output channel (preview renders). */
  quiet?: boolean;
}

/** Everything the commands need: pandoc location, config, profiles, filters, trust, running. */
export class PandocService implements vscode.Disposable {
  private readonly runner: PandocRunner;
  private readonly bundledRoot: string;
  private located?: { key: string; location: PandocLocation };
  private readonly changeEmitter = new vscode.EventEmitter<void>();
  readonly onDidChange = this.changeEmitter.event;
  private limitedModeShown = false;

  constructor(
    private readonly context: vscode.ExtensionContext,
    readonly output: vscode.OutputChannel,
    private readonly diagnostics: vscode.DiagnosticCollection,
    opts: ServiceOptions = {},
  ) {
    this.runner = opts.runner ?? createExecFileRunner();
    this.bundledRoot = opts.bundledRoot ?? path.join(context.extensionPath, 'bundled');
    context.subscriptions.push(
      vscode.workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration('pandocForge')) {
          this.located = undefined;
          this.changeEmitter.fire();
        }
      }),
      vscode.workspace.onDidGrantWorkspaceTrust(() => this.changeEmitter.fire()),
    );
  }

  dispose(): void {
    this.changeEmitter.dispose();
  }

  config(scope?: vscode.ConfigurationScope): ForgeConfig {
    return readConfig(scope);
  }

  get trusted(): boolean {
    return isWorkspaceTrusted();
  }

  bundledDir(kind: 'profiles' | 'filters'): string {
    return path.join(this.bundledRoot, kind);
  }

  workspaceRoots(): string[] {
    return (vscode.workspace.workspaceFolders ?? []).map((f) => f.uri.fsPath);
  }

  /** Locate pandoc (cached until the configuration changes or `force`). */
  async locate(force = false): Promise<PandocLocation> {
    const key = this.config().pandocPath;
    if (!force && this.located && this.located.key === key) return this.located.location;
    const location = await findPandoc({ configuredPath: key || undefined, runner: this.runner });
    this.located = { key, location };
    this.changeEmitter.fire();
    return location;
  }

  /** pandoc or a friendly message with install help. Never throws. */
  async ensurePandoc(): Promise<PandocInfo | undefined> {
    const loc = await this.locate();
    if (loc.found) return loc.info;
    this.output.appendLine(`pandoc not found: ${loc.reason}`);
    const choice = await vscode.window.showErrorMessage(`Pandoc Forge: ${loc.reason}`, 'Install help', 'Set pandoc path', 'Run Doctor');
    if (choice === 'Install help') void vscode.env.openExternal(vscode.Uri.parse('https://pandoc.org/installing.html'));
    else if (choice === 'Set pandoc path') void vscode.commands.executeCommand('workbench.action.openSettings', 'pandocForge.pandocPath');
    else if (choice === 'Run Doctor') void vscode.commands.executeCommand('pandocForge.doctor');
    return undefined;
  }

  async plugins(): Promise<LoadedPlugin[]> {
    if (!this.trusted) return [];
    const cfg = this.config();
    return discoverPlugins({ workspaceRoots: this.workspaceRoots(), workspaceTrusted: true, trustedPlugins: cfg.trustPlugins });
  }

  async profiles(): Promise<ResolvedProfiles> {
    const plugins = await this.plugins();
    return resolveProfiles({
      workspaceRoots: this.workspaceRoots(),
      bundledDir: this.bundledDir('profiles'),
      pluginFiles: plugins.flatMap(pluginProfileFiles),
    });
  }

  /** The active profile: the workspace selection, else the `defaultProfile` setting, else none. */
  async activeProfile(): Promise<Profile | undefined> {
    const { profiles } = await this.profiles();
    const selected = this.context.workspaceState.get<string>(STATE_PROFILE);
    return findProfile(profiles, selected) ?? findProfile(profiles, this.config().defaultProfile || undefined);
  }

  async setActiveProfile(nameOrPath: string | undefined): Promise<void> {
    await this.context.workspaceState.update(STATE_PROFILE, nameOrPath);
    this.changeEmitter.fire();
  }

  /** All Lua filters that can be offered: bundled, `.pandoc-forge/filters/*.lua`, plugins (trusted workspaces only). */
  async availableFilters(): Promise<FilterRef[]> {
    const refs: FilterRef[] = [];
    const bundled = await walkFiles(this.bundledDir('filters'), { match: (f) => f.endsWith('.lua'), maxDepth: 1 });
    for (const f of bundled) refs.push({ path: f, kind: 'lua', name: path.basename(f, '.lua'), source: 'bundled', trusted: true });
    if (!this.trusted) return refs;
    for (const root of this.workspaceRoots()) {
      const dir = path.join(root, '.pandoc-forge', 'filters');
      for (const f of await walkFiles(dir, { match: (x) => x.endsWith('.lua'), maxDepth: 2 })) {
        refs.push({ path: f, kind: 'lua', name: path.relative(root, f), source: 'workspace', trusted: true });
      }
    }
    for (const p of await this.plugins()) refs.push(...pluginFilters(p));
    return refs;
  }

  activeFilterNames(): string[] {
    return this.context.workspaceState.get<string[]>(STATE_FILTERS) ?? [];
  }

  async setActiveFilters(names: string[]): Promise<void> {
    await this.context.workspaceState.update(STATE_FILTERS, names);
    this.changeEmitter.fire();
  }

  /** Filters that will actually be applied: selected ones plus `luaFilters` from settings; none when untrusted. */
  async effectiveFilters(scope?: vscode.ConfigurationScope): Promise<FilterRef[]> {
    if (!this.trusted) {
      if (!this.limitedModeShown) {
        this.limitedModeShown = true;
        this.output.appendLine(LIMITED_MODE_MESSAGE);
      }
      return [];
    }
    const available = await this.availableFilters();
    const byName = new Map(available.map((f) => [f.name ?? f.path, f]));
    const byPath = new Map(available.map((f) => [f.path, f]));
    const out: FilterRef[] = [];
    const add = (f: FilterRef | undefined): void => {
      if (f && !out.some((x) => x.path === f.path)) out.push(f);
    };
    for (const n of this.activeFilterNames()) add(byName.get(n) ?? byPath.get(n));
    for (const s of this.config(scope).luaFilters) {
      const resolved = byName.get(s) ?? byPath.get(s) ?? byName.get(s.replace(/\.lua$/, ''));
      if (resolved) add(resolved);
      else {
        const abs = path.isAbsolute(s) ? s : path.resolve(this.workspaceRoots()[0] ?? process.cwd(), s);
        add({ path: abs, kind: abs.endsWith('.lua') ? 'lua' : 'json', name: path.basename(abs), source: 'setting', trusted: this.trusted });
      }
    }
    return out;
  }

  /** Decide `--citeproc` from the setting and the document's front matter. */
  async wantsCiteproc(cfg: ForgeConfig, text?: string, file?: string): Promise<boolean> {
    if (cfg.citeproc === 'always') return true;
    if (cfg.citeproc === 'never') return false;
    if (cfg.bibliography.length) return true;
    let body = text;
    if (body === undefined && file) {
      try {
        body = await readFile(file, 'utf8');
      } catch {
        body = '';
      }
    }
    const hints = frontMatterCitationHints(body ?? '');
    return hints.hasBibliography || hints.hasReferences;
  }

  /** Assemble a request for a file or text: profile, filters, citations, engine, extra args. */
  async buildRequest(
    source: { file: string; text?: string },
    to: string,
    output: string | undefined,
    extra: Partial<ConversionRequest> = {},
    scope?: vscode.ConfigurationScope,
  ): Promise<ConversionRequest> {
    const cfg = this.config(scope);
    const profile = await this.activeProfile();
    const filters = await this.effectiveFilters(scope);
    const citeproc = await this.wantsCiteproc(cfg, source.text, source.file);
    const req: ConversionRequest = {
      ...(source.text !== undefined ? { inputText: source.text } : { input: source.file }),
      to,
      output,
      profile: profile?.path,
      filters,
      bibliography: cfg.bibliography.length ? cfg.bibliography : undefined,
      csl: cfg.csl || undefined,
      citeproc,
      engine: to === 'pdf' ? cfg.pdfEngine : undefined,
      extraArgs: cfg.extraArgs,
      cwd: path.dirname(source.file),
      resourcePath: [path.dirname(source.file)],
      ...extra,
    };
    return req;
  }

  /** Run a conversion, log the exact command and diagnostics, publish diagnostics on the document. */
  async run(req: ConversionRequest, opts: RunOptions = {}): Promise<ConversionResult | undefined> {
    const pandoc = await this.ensurePandoc();
    if (!pandoc) return undefined;
    const cfg = this.config(opts.document?.uri ?? opts.uri);
    const ac = new AbortController();
    const sub = opts.token?.onCancellationRequested(() => ac.abort());
    opts.signal?.addEventListener('abort', () => ac.abort(), { once: true });
    try {
      const result = await convert(req, {
        pandoc,
        runner: this.runner,
        timeoutMs: cfg.timeoutMs,
        signal: ac.signal,
        allowExternalFilters: this.trusted,
      });
      if (!opts.quiet) {
        this.output.appendLine(`$ ${formatCommand(result.command)}`);
        for (const d of result.diagnostics) this.output.appendLine(`  ${formatDiagnostic(d)}`);
        this.output.appendLine(result.ok ? `  ok in ${result.durationMs} ms${result.outputPath ? ` → ${result.outputPath}` : ''}` : `  failed (exit ${result.exitCode ?? 'n/a'})`);
      }
      const uri = opts.document?.uri ?? opts.uri;
      if (uri) publishDiagnostics(this.diagnostics, uri, result.diagnostics, opts.document);
      return result;
    } finally {
      sub?.dispose();
    }
  }

  async outputFormats(): Promise<string[]> {
    const loc = await this.locate();
    if (!loc.found) return [];
    return listOutputFormats(this.runner, loc.info.path);
  }

  async doctorReport(): Promise<{ report: DoctorReport; text: string }> {
    const cfg = this.config();
    const bundledFilters = (await walkFiles(this.bundledDir('filters'), { match: (f) => f.endsWith('.lua'), maxDepth: 1 })).map((f) => path.basename(f, '.lua'));
    const report = await doctor({
      configuredPath: cfg.pandocPath || undefined,
      runner: this.runner,
      profiles: { workspaceRoots: this.workspaceRoots(), bundledDir: this.bundledDir('profiles') },
      plugins: { workspaceRoots: this.workspaceRoots(), workspaceTrusted: this.trusted, trustedPlugins: cfg.trustPlugins },
      workspaceTrusted: this.trusted,
      bundledFilters,
    });
    return { report, text: formatDoctorReport(report) };
  }
}
