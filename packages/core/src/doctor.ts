import { detectTools, findPandoc, PDF_ENGINES } from './detect.js';
import type { DetectOptions } from './detect.js';
import { discoverPlugins } from './plugins.js';
import type { DiscoverPluginsOptions } from './plugins.js';
import { resolveProfiles } from './profiles.js';
import type { ResolveProfilesOptions } from './profiles.js';
import type { LoadedPlugin, PandocLocation, Profile } from './types.js';
import { CORE_NAME } from './version.js';

export interface DoctorOptions extends DetectOptions {
  profiles?: ResolveProfilesOptions;
  plugins?: DiscoverPluginsOptions;
  /** The surface's trust state (VS Code workspace trust; `--trust` on the CLI). */
  workspaceTrusted?: boolean;
  /** Bundled filter names, for the report. */
  bundledFilters?: string[];
}

export interface DoctorReport {
  core: string;
  pandoc: PandocLocation;
  pdfEngines: Record<string, string | undefined>;
  tools: Record<string, string | undefined>;
  profiles: Profile[];
  profileErrors: Array<{ file: string; error: string }>;
  plugins: LoadedPlugin[];
  bundledFilters: string[];
  workspaceTrusted: boolean;
}

export async function doctor(opts: DoctorOptions = {}): Promise<DoctorReport> {
  const pandoc = await findPandoc(opts);
  const toolOpts = { env: opts.env, platform: opts.platform, exists: opts.exists };
  const pdfEngines = await detectTools(Object.keys(PDF_ENGINES), toolOpts);
  const tools = await detectTools(['pandoc-crossref', 'typst'], toolOpts);
  const { profiles, errors } = opts.profiles ? await resolveProfiles(opts.profiles) : { profiles: [], errors: [] };
  const plugins = opts.plugins ? await discoverPlugins(opts.plugins) : [];
  return {
    core: CORE_NAME,
    pandoc,
    pdfEngines,
    tools,
    profiles,
    profileErrors: errors,
    plugins,
    bundledFilters: opts.bundledFilters ?? [],
    workspaceTrusted: opts.workspaceTrusted ?? false,
  };
}

/** Human-readable report (Markdown-ish plain text; safe for an output channel or a terminal). */
export function formatDoctorReport(r: DoctorReport): string {
  const lines: string[] = ['Pandoc Forge doctor', ''];
  if (r.pandoc.found) {
    const i = r.pandoc.info;
    lines.push(`pandoc: ${i.version} at ${i.path} (found via ${i.source}; minimum ${i.minVersion}: ${i.supported ? 'ok' : 'TOO OLD'})`);
    if (i.scriptingEngine) lines.push(`  scripting engine: ${i.scriptingEngine}`);
    if (i.dataDir) lines.push(`  user data directory: ${i.dataDir}`);
  } else {
    lines.push(`pandoc: NOT FOUND — ${r.pandoc.reason}`);
    lines.push(`  ${r.pandoc.installHelp}`);
    if (r.pandoc.searched.length) lines.push(`  searched: ${r.pandoc.searched.join(', ')}`);
  }
  lines.push('');
  const engines = Object.entries(r.pdfEngines);
  const present = engines.filter(([, p]) => p);
  lines.push(`PDF engines: ${present.length ? present.map(([n, p]) => `${n} (${p})`).join(', ') : 'none found'}`);
  lines.push(`  default engine typst: ${r.pdfEngines['typst'] ? 'available' : 'not installed (https://typst.app / brew install typst)'}`);
  lines.push(`pandoc-crossref: ${r.tools['pandoc-crossref'] ?? 'not installed (optional, GPL, never vendored)'}`);
  lines.push('');
  lines.push(`Profiles (${r.profiles.length}):`);
  for (const p of r.profiles) lines.push(`  ${p.name} [${p.source}]${p.to ? ` → ${p.to}` : ''} — ${p.path}`);
  for (const e of r.profileErrors) lines.push(`  ! ${e.file}: ${e.error}`);
  lines.push('');
  lines.push(`Bundled Lua filters (${r.bundledFilters.length}): ${r.bundledFilters.join(', ') || '—'}`);
  lines.push('');
  lines.push(`Plugins (${r.plugins.length}):`);
  for (const p of r.plugins) {
    const f = p.manifest.filters?.length ?? 0;
    const nonLua = (p.manifest.filters ?? []).filter((x) => (x.kind ?? 'lua') !== 'lua').length;
    lines.push(`  ${p.manifest.name} ${p.manifest.version} [${p.source}] — ${f} filter(s)${nonLua ? `, ${nonLua} non-Lua (${p.trusted ? 'trusted' : 'REFUSED until trusted'})` : ''} — ${p.dir}`);
    for (const e of p.errors) lines.push(`    ! ${e}`);
  }
  lines.push('');
  lines.push(`Workspace trust: ${r.workspaceTrusted ? 'trusted (filters and plugins may run)' : 'untrusted or limited (no filters, no plugins)'}`);
  return lines.join('\n');
}
