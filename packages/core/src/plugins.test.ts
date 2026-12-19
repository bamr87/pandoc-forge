import { readFile, mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resolveInside } from './fsutil.js';
import { pluginManifestSchema } from './pluginSchema.js';
import { discoverPlugins, isPluginTrusted, loadPlugin, loadQuartoExtension, pluginFilters, pluginProfileFiles, validatePluginManifest } from './plugins.js';

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'forge-plugins-'));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

const good = {
  name: 'fleet-callouts',
  version: '1.0.0',
  apiVersion: 1,
  description: 'Callouts',
  filters: [{ name: 'callouts', path: 'filters/callouts.lua' }],
  profiles: ['profiles/callouts.yaml'],
};

describe('plugin manifest schema', () => {
  it('matches the published JSON Schema byte for byte (as JSON)', async () => {
    const published = JSON.parse(await readFile(fileURLToPath(new URL('../../../plugins/schema/forge-plugin.schema.json', import.meta.url)), 'utf8'));
    expect(JSON.parse(JSON.stringify(pluginManifestSchema))).toEqual(published);
  });

  it('accepts a valid manifest and applies defaults', () => {
    const v = validatePluginManifest(good);
    expect(v.ok).toBe(true);
    expect(v.manifest?.filters?.[0]?.kind).toBe('lua');
  });

  it('rejects unknown keys, bad names, escaping paths and the wrong apiVersion', () => {
    expect(validatePluginManifest({ ...good, extra: 1 }).errors[0]).toMatch(/additional properties/);
    expect(validatePluginManifest({ ...good, name: 'Bad Name' }).errors[0]).toMatch(/pattern/);
    expect(validatePluginManifest({ ...good, apiVersion: 2 }).errors[0]).toMatch(/apiVersion/);
    expect(validatePluginManifest({ ...good, filters: [{ name: 'x', path: '../../etc/passwd' }] }).ok).toBe(false);
    expect(validatePluginManifest({ ...good, filters: [{ name: 'x', path: '/abs/x.lua' }] }).ok).toBe(false);
    expect(validatePluginManifest({ ...good, filters: [{ name: 'x', path: 'a/../../x.lua' }] }).ok).toBe(false);
    expect(validatePluginManifest({ ...good, filters: [{ name: 'x', path: 'ok/../x.lua' }] }).ok).toBe(false); // any .. segment is refused by the schema
    expect(validatePluginManifest({ ...good, writers: [{ name: 'w', path: 'w.py' }] }).ok).toBe(false);
  });
});

describe('resolveInside', () => {
  it('keeps paths inside the root', () => {
    expect(resolveInside('/p', 'a/b.lua')).toBe(path.resolve('/p/a/b.lua'));
    expect(resolveInside('/p', '../x')).toBeUndefined();
    expect(resolveInside('/p', '/abs')).toBeUndefined();
    expect(resolveInside('/p', 'a/../../x')).toBeUndefined();
    expect(resolveInside('/p', '')).toBeUndefined();
    expect(resolveInside('/p', 'C:\\x')).toBeUndefined();
  });
});

describe('loadPlugin', () => {
  async function writePlugin(name: string, manifest: string, files: Record<string, string> = {}): Promise<string> {
    const p = path.join(dir, '.pandoc-forge', 'plugins', name);
    await mkdir(p, { recursive: true });
    await writeFile(path.join(p, 'forge-plugin.yml'), manifest);
    for (const [rel, content] of Object.entries(files)) {
      await mkdir(path.dirname(path.join(p, rel)), { recursive: true });
      await writeFile(path.join(p, rel), content);
    }
    return p;
  }

  it('loads a valid plugin and exposes its filters and profiles', async () => {
    const p = await writePlugin('callouts', 'name: callouts\nversion: 1.0.0\napiVersion: 1\nfilters:\n  - name: callouts\n    path: callouts.lua\nprofiles:\n  - p.yaml\n', { 'callouts.lua': '-- x', 'p.yaml': 'to: html\n' });
    const loaded = await loadPlugin(p, { workspaceTrusted: true, trustedPlugins: [] });
    expect(loaded.errors).toEqual([]);
    expect(loaded.trusted).toBe(false);
    const filters = pluginFilters(loaded);
    expect(filters).toHaveLength(1);
    expect(filters[0]).toMatchObject({ kind: 'lua', trusted: true, name: 'callouts/callouts', source: 'plugin' });
    expect(pluginProfileFiles(loaded)).toEqual([path.join(p, 'p.yaml')]);
  });

  it('flags missing files, non-Lua filters without exec, and contributes nothing when broken', async () => {
    const p = await writePlugin('py', 'name: py\nversion: 1.0.0\napiVersion: 1\nfilters:\n  - name: pyf\n    path: f.py\n    kind: python\n');
    const loaded = await loadPlugin(p, { workspaceTrusted: true, trustedPlugins: ['py'] });
    expect(loaded.errors.some((e) => /does not exist/.test(e))).toBe(true);
    expect(loaded.errors.some((e) => /capabilities\.exec/.test(e))).toBe(true);
    expect(pluginFilters(loaded)).toEqual([]);
  });

  it('marks non-Lua filters trusted only when the workspace trusts the plugin', async () => {
    const p = await writePlugin('py', 'name: py\nversion: 1.0.0\napiVersion: 1\ncapabilities:\n  exec: true\nfilters:\n  - name: pyf\n    path: f.py\n    kind: python\n', { 'f.py': '#' });
    const untrusted = await loadPlugin(p, { workspaceTrusted: true, trustedPlugins: [] });
    expect(pluginFilters(untrusted)[0]?.trusted).toBe(false);
    const trusted = await loadPlugin(p, { workspaceTrusted: true, trustedPlugins: ['py'] });
    expect(pluginFilters(trusted)[0]?.trusted).toBe(true);
    const noWorkspaceTrust = await loadPlugin(p, { workspaceTrusted: false, trustedPlugins: ['*'] });
    expect(pluginFilters(noWorkspaceTrust)[0]?.trusted).toBe(false);
    expect(isPluginTrusted('any', { workspaceTrusted: true, trustedPlugins: ['*'] })).toBe(true);
  });

  it('reports an invalid manifest', async () => {
    const p = await writePlugin('bad', 'name: Bad\nversion: nope\n');
    const loaded = await loadPlugin(p);
    expect(loaded.errors.length).toBeGreaterThan(0);
    expect(loaded.errors[0]).toMatch(/forge-plugin\.yml/);
  });

  it('discovers forge plugins and Quarto extensions in a workspace', async () => {
    await writePlugin('a', 'name: a\nversion: 1.0.0\napiVersion: 1\n');
    const q = path.join(dir, '_extensions', 'fancy');
    await mkdir(q, { recursive: true });
    await writeFile(path.join(q, '_extension.yml'), 'title: Fancy\nversion: 2.0.0\ncontributes:\n  filters:\n    - fancy.lua\n    - other.py\n');
    await writeFile(path.join(q, 'fancy.lua'), '-- lua');
    const found = await discoverPlugins({ workspaceRoots: [dir] });
    expect(found.map((p) => `${p.source}:${p.manifest.name}`)).toEqual(['workspace:a', 'quarto:quarto-fancy']);
    const quarto = found[1]!;
    expect(quarto.manifest.filters).toHaveLength(1);
    expect(quarto.errors.some((e) => /not Lua/.test(e))).toBe(true);
    const direct = await loadQuartoExtension(q);
    expect(direct.manifest.version).toBe('2.0.0');
  });
});
