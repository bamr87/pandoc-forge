import { readFile } from 'node:fs/promises';
import * as path from 'node:path';
import { Ajv } from 'ajv';
import type { ErrorObject, ValidateFunction } from 'ajv';
import { parse as parseYaml } from 'yaml';
import { isDirectory, isFile, resolveInside } from './fsutil.js';
import { pluginManifestSchema } from './pluginSchema.js';
import type { FilterRef, LoadedPlugin, PluginManifest } from './types.js';

export const PLUGIN_MANIFEST_FILE = 'forge-plugin.yml';
export const QUARTO_EXTENSION_FILE = '_extension.yml';

export interface ManifestValidation {
  ok: boolean;
  manifest?: PluginManifest;
  errors: string[];
}

let validator: ValidateFunction | undefined;
function getValidator(): ValidateFunction {
  if (!validator) {
    const ajv = new Ajv({ allErrors: true, strict: true, useDefaults: true });
    validator = ajv.compile(pluginManifestSchema as unknown as object);
  }
  return validator;
}

function formatAjvError(e: ErrorObject): string {
  const where = e.instancePath ? e.instancePath.replace(/^\//, '').replace(/\//g, '.') : 'manifest';
  const extra = e.keyword === 'additionalProperties' ? ` (${String((e.params as { additionalProperty?: string }).additionalProperty)})` : '';
  return `${where}: ${e.message ?? e.keyword}${extra}`;
}

/** Validate a parsed manifest object against the apiVersion 1 JSON Schema. */
export function validatePluginManifest(data: unknown): ManifestValidation {
  const validate = getValidator();
  const copy: unknown = data && typeof data === 'object' ? JSON.parse(JSON.stringify(data)) : data;
  if (validate(copy)) return { ok: true, manifest: copy as PluginManifest, errors: [] };
  return { ok: false, errors: (validate.errors ?? []).map(formatAjvError) };
}

export interface TrustOptions {
  /** The surface's workspace-level trust (VS Code workspace trust; `--trust` on the CLI). */
  workspaceTrusted?: boolean;
  /** Plugin names the user trusts for non-Lua filters; `*` trusts all (only with workspace trust). */
  trustedPlugins?: string[];
}

export function isPluginTrusted(name: string, trust: TrustOptions): boolean {
  if (!trust.workspaceTrusted) return false;
  const list = trust.trustedPlugins ?? [];
  return list.includes('*') || list.includes(name);
}

/** Load and validate one plugin directory. Never throws; problems land in `errors`. */
export async function loadPlugin(dir: string, trust: TrustOptions = {}, source: LoadedPlugin['source'] = 'workspace'): Promise<LoadedPlugin> {
  const manifestPath = path.join(dir, PLUGIN_MANIFEST_FILE);
  const errors: string[] = [];
  let manifest: PluginManifest = { name: path.basename(dir), version: '0.0.0', apiVersion: 1 };
  try {
    const text = await readFile(manifestPath, 'utf8');
    const data: unknown = parseYaml(text);
    const v = validatePluginManifest(data);
    if (v.ok && v.manifest) manifest = v.manifest;
    else errors.push(...v.errors.map((e) => `${PLUGIN_MANIFEST_FILE}: ${e}`));
  } catch (e) {
    errors.push(`${PLUGIN_MANIFEST_FILE}: ${e instanceof Error ? e.message : String(e)}`);
  }
  // Every referenced path must stay inside the plugin directory and exist.
  const checkPath = async (rel: string, what: string): Promise<void> => {
    const abs = resolveInside(dir, rel);
    if (!abs) errors.push(`${what} "${rel}" escapes the plugin directory`);
    else if (!(await isFile(abs))) errors.push(`${what} "${rel}" does not exist`);
  };
  for (const f of manifest.filters ?? []) await checkPath(f.path, `filter ${f.name}`);
  for (const p of manifest.profiles ?? []) await checkPath(p, 'profile');
  for (const t of manifest.templates ?? []) await checkPath(t, 'template');
  for (const r of manifest.readers ?? []) await checkPath(r.path, `reader ${r.name}`);
  for (const w of manifest.writers ?? []) await checkPath(w.path, `writer ${w.name}`);
  const wantsExec = (manifest.filters ?? []).some((f) => (f.kind ?? 'lua') !== 'lua');
  if (wantsExec && !manifest.capabilities?.exec) {
    errors.push('declares a non-Lua filter but capabilities.exec is false; set `capabilities: { exec: true }` or make the filter Lua');
  }
  return { manifest, dir: path.resolve(dir), manifestPath, source, trusted: isPluginTrusted(manifest.name, trust), errors };
}

/**
 * Read a Quarto-style `_extensions/<name>/_extension.yml` (`contributes.filters: [a.lua]`) as a
 * read-only plugin. Only Lua entries are honoured; Quarto's own extension code is never copied.
 */
export async function loadQuartoExtension(dir: string, trust: TrustOptions = {}): Promise<LoadedPlugin> {
  const manifestPath = path.join(dir, QUARTO_EXTENSION_FILE);
  const errors: string[] = [];
  const name = path.basename(dir).toLowerCase().replace(/[^a-z0-9-]/g, '-');
  const manifest: PluginManifest = { name: `quarto-${name}`, version: '0.0.0', apiVersion: 1, filters: [] };
  try {
    const data = parseYaml(await readFile(manifestPath, 'utf8')) as Record<string, unknown> | null;
    if (data && typeof data === 'object') {
      if (typeof data['version'] === 'string' && /^\d+\.\d+\.\d+/.test(data['version'])) manifest.version = data['version'];
      if (typeof data['title'] === 'string') manifest.description = data['title'];
      const contributes = data['contributes'] as Record<string, unknown> | undefined;
      const filters = contributes?.['filters'];
      if (Array.isArray(filters)) {
        for (const f of filters) {
          const rel = typeof f === 'string' ? f : f && typeof f === 'object' && typeof (f as { path?: unknown }).path === 'string' ? (f as { path: string }).path : undefined;
          if (!rel) continue;
          if (!rel.endsWith('.lua')) {
            errors.push(`filter "${rel}" is not Lua; Quarto extensions contribute only Lua filters here`);
            continue;
          }
          const abs = resolveInside(dir, rel);
          if (!abs) errors.push(`filter "${rel}" escapes the extension directory`);
          else if (!(await isFile(abs))) errors.push(`filter "${rel}" does not exist`);
          else manifest.filters!.push({ name: path.basename(rel, '.lua').toLowerCase().replace(/[^a-z0-9-]/g, '-'), path: rel, kind: 'lua' });
        }
      }
    }
  } catch (e) {
    errors.push(`${QUARTO_EXTENSION_FILE}: ${e instanceof Error ? e.message : String(e)}`);
  }
  return { manifest, dir: path.resolve(dir), manifestPath, source: 'quarto', trusted: isPluginTrusted(manifest.name, trust), errors };
}

export interface DiscoverPluginsOptions extends TrustOptions {
  workspaceRoots?: string[];
  /** Extra plugin directories (settings, bundled). */
  extraDirs?: string[];
  /** Also read Quarto-style `_extensions/`. Default true. */
  quarto?: boolean;
}

/** Discover `.pandoc-forge/plugins/*\/forge-plugin.yml` and `_extensions/*\/_extension.yml`. */
export async function discoverPlugins(opts: DiscoverPluginsOptions): Promise<LoadedPlugin[]> {
  const { readdir } = await import('node:fs/promises');
  const out: LoadedPlugin[] = [];
  const seen = new Set<string>();
  const addDir = async (dir: string, kind: 'forge' | 'quarto'): Promise<void> => {
    const key = path.resolve(dir);
    if (seen.has(key)) return;
    seen.add(key);
    out.push(kind === 'forge' ? await loadPlugin(key, opts, 'workspace') : await loadQuartoExtension(key, opts));
  };
  const scan = async (parent: string, marker: string, kind: 'forge' | 'quarto'): Promise<void> => {
    if (!(await isDirectory(parent))) return;
    let names: string[];
    try {
      names = (await readdir(parent, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort();
    } catch {
      return;
    }
    for (const n of names) {
      const dir = path.join(parent, n);
      if (await isFile(path.join(dir, marker))) await addDir(dir, kind);
    }
  };
  for (const root of opts.workspaceRoots ?? []) {
    await scan(path.join(root, '.pandoc-forge', 'plugins'), PLUGIN_MANIFEST_FILE, 'forge');
    if (opts.quarto !== false) await scan(path.join(root, '_extensions'), QUARTO_EXTENSION_FILE, 'quarto');
  }
  for (const dir of opts.extraDirs ?? []) {
    if (await isFile(path.join(dir, PLUGIN_MANIFEST_FILE))) await addDir(dir, 'forge');
  }
  return out;
}

/** The filters a plugin contributes, as FilterRefs with absolute paths. Plugins with errors contribute nothing. */
export function pluginFilters(plugin: LoadedPlugin): FilterRef[] {
  if (plugin.errors.length) return [];
  const refs: FilterRef[] = [];
  for (const f of plugin.manifest.filters ?? []) {
    const abs = resolveInside(plugin.dir, f.path);
    if (!abs) continue;
    const kind = f.kind ?? 'lua';
    refs.push({ path: abs, kind, name: `${plugin.manifest.name}/${f.name}`, source: 'plugin', trusted: kind === 'lua' ? true : plugin.trusted });
  }
  return refs;
}

/** Absolute paths of the defaults files a plugin contributes. */
export function pluginProfileFiles(plugin: LoadedPlugin): string[] {
  if (plugin.errors.length) return [];
  return (plugin.manifest.profiles ?? []).map((p) => resolveInside(plugin.dir, p)).filter((p): p is string => Boolean(p));
}
