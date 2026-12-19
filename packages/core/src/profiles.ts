import { readFile } from 'node:fs/promises';
import * as path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { isDirectory, walkFiles } from './fsutil.js';
import type { Profile } from './types.js';

export interface ProfileHeader {
  name?: string;
  description?: string;
  targets?: string[];
}

/**
 * Metadata lives in the leading comment block of a defaults file so the file stays a plain
 * pandoc defaults file:
 *
 *   # name: jekyll-zer0
 *   # description: Jekyll front matter preserved, kramdown-friendly GFM
 *   # targets: gfm, markdown
 */
export function parseProfileHeader(text: string): ProfileHeader {
  const header: ProfileHeader = {};
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === '' || line === '---') continue;
    if (!line.startsWith('#')) break;
    const m = /^#\s*(name|description|targets)\s*:\s*(.*)$/i.exec(line);
    if (!m) continue;
    const key = (m[1] ?? '').toLowerCase();
    const value = (m[2] ?? '').trim();
    if (key === 'name') header.name = value;
    else if (key === 'description') header.description = value;
    else if (key === 'targets') header.targets = value.split(',').map((s) => s.trim()).filter(Boolean);
  }
  return header;
}

function profileNameFromPath(p: string): string {
  return path.basename(p).replace(/\.defaults\.ya?ml$/i, '').replace(/\.ya?ml$/i, '');
}

/** Load one defaults file as a Profile. Throws on unreadable files or invalid YAML. */
export async function loadProfile(file: string, source: Profile['source']): Promise<Profile> {
  const text = await readFile(file, 'utf8');
  return profileFromText(text, file, source);
}

export function profileFromText(text: string, file: string, source: Profile['source']): Profile {
  const header = parseProfileHeader(text);
  const parsed: unknown = parseYaml(text);
  const defaults = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
  const to = typeof defaults['to'] === 'string' ? defaults['to'] : typeof defaults['writer'] === 'string' ? defaults['writer'] : undefined;
  const from = typeof defaults['from'] === 'string' ? defaults['from'] : typeof defaults['reader'] === 'string' ? defaults['reader'] : undefined;
  return {
    name: header.name ?? profileNameFromPath(file),
    description: header.description,
    targets: header.targets,
    path: file,
    source,
    to,
    from,
    defaults,
  };
}

export interface ResolveProfilesOptions {
  /** Workspace roots to search (`.pandoc-forge/profiles/*.yaml` and `**\/*.defaults.yaml`). */
  workspaceRoots?: string[];
  /** The bundled `profiles/` directory. */
  bundledDir?: string;
  /** Extra defaults files contributed by plugins. */
  pluginFiles?: string[];
  maxDepth?: number;
}

export interface ResolvedProfiles {
  profiles: Profile[];
  /** Files that looked like profiles but failed to load, with the reason. */
  errors: Array<{ file: string; error: string }>;
}

const isYaml = (f: string): boolean => /\.ya?ml$/i.test(f);
const isDefaultsFile = (f: string): boolean => /\.defaults\.ya?ml$/i.test(f);

/**
 * Collect profiles: workspace first (so a workspace profile shadows a bundled one of the same
 * name), then plugin-provided, then bundled. Sorted by name within each source; stable.
 */
export async function resolveProfiles(opts: ResolveProfilesOptions): Promise<ResolvedProfiles> {
  const found: Array<{ file: string; source: Profile['source'] }> = [];
  const seen = new Set<string>();
  const add = (file: string, source: Profile['source']): void => {
    const key = path.resolve(file);
    if (seen.has(key)) return;
    seen.add(key);
    found.push({ file: key, source });
  };

  for (const root of opts.workspaceRoots ?? []) {
    const dir = path.join(root, '.pandoc-forge', 'profiles');
    if (await isDirectory(dir)) {
      for (const f of await walkFiles(dir, { match: isYaml, maxDepth: 1 })) add(f, 'workspace');
    }
    for (const f of await walkFiles(root, { match: isDefaultsFile, maxDepth: opts.maxDepth ?? 6 })) add(f, 'workspace');
  }
  for (const f of opts.pluginFiles ?? []) add(f, 'plugin');
  if (opts.bundledDir && (await isDirectory(opts.bundledDir))) {
    for (const f of await walkFiles(opts.bundledDir, { match: isYaml, maxDepth: 1 })) add(f, 'bundled');
  }

  const profiles: Profile[] = [];
  const errors: ResolvedProfiles['errors'] = [];
  for (const { file, source } of found) {
    try {
      profiles.push(await loadProfile(file, source));
    } catch (e) {
      errors.push({ file, error: e instanceof Error ? e.message : String(e) });
    }
  }
  const order: Record<Profile['source'], number> = { workspace: 0, plugin: 1, bundled: 2 };
  profiles.sort((a, b) => order[a.source] - order[b.source] || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return { profiles, errors };
}

/** Find a profile by name or by path (exact, then basename match). */
export function findProfile(profiles: Profile[], nameOrPath: string | undefined): Profile | undefined {
  if (!nameOrPath) return undefined;
  const wanted = nameOrPath.trim();
  return (
    profiles.find((p) => p.path === wanted || p.path === path.resolve(wanted)) ??
    profiles.find((p) => p.name === wanted) ??
    profiles.find((p) => path.basename(p.path) === wanted)
  );
}
