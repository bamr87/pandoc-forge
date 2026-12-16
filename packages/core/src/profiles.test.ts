import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { findProfile, parseProfileHeader, profileFromText, resolveProfiles } from './profiles.js';

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'forge-profiles-'));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('profiles', () => {
  it('parses the comment header and the defaults body', () => {
    const p = profileFromText('# name: jekyll-zer0\n# description: Jekyll posts\n# targets: gfm, markdown\n#\n# more comment\nto: gfm\nfrom: markdown\nwrap: preserve\n', '/x/jekyll-zer0.yaml', 'bundled');
    expect(p.name).toBe('jekyll-zer0');
    expect(p.description).toBe('Jekyll posts');
    expect(p.targets).toEqual(['gfm', 'markdown']);
    expect(p.to).toBe('gfm');
    expect(p.from).toBe('markdown');
    expect(p.defaults['wrap']).toBe('preserve');
  });

  it('falls back to the file name and tolerates a missing header', () => {
    expect(parseProfileHeader('to: html\n')).toEqual({});
    const p = profileFromText('to: html\n', '/w/site.defaults.yaml', 'workspace');
    expect(p.name).toBe('site');
  });

  it('resolves workspace, plugin and bundled profiles in that order and dedupes', async () => {
    const bundled = path.join(dir, 'bundled');
    const ws = path.join(dir, 'ws');
    await mkdir(path.join(bundled), { recursive: true });
    await mkdir(path.join(ws, '.pandoc-forge', 'profiles'), { recursive: true });
    await mkdir(path.join(ws, 'docs'), { recursive: true });
    await mkdir(path.join(ws, 'node_modules', 'x'), { recursive: true });
    await writeFile(path.join(bundled, 'generic.yaml'), '# name: generic\nstandalone: true\n');
    await writeFile(path.join(bundled, 'zeta.yaml'), '# name: zeta\nto: html\n');
    await writeFile(path.join(ws, '.pandoc-forge', 'profiles', 'mine.yaml'), '# name: mine\nto: docx\n');
    await writeFile(path.join(ws, 'docs', 'site.defaults.yaml'), 'to: html\n');
    await writeFile(path.join(ws, 'node_modules', 'x', 'ignored.defaults.yaml'), 'to: html\n');
    await writeFile(path.join(ws, 'docs', 'broken.defaults.yaml'), 'to: [unclosed\n');
    const plugin = path.join(dir, 'plug.yaml');
    await writeFile(plugin, '# name: plug\nto: rst\n');

    const r = await resolveProfiles({ workspaceRoots: [ws], bundledDir: bundled, pluginFiles: [plugin] });
    expect(r.profiles.map((p) => `${p.source}:${p.name}`)).toEqual(['workspace:mine', 'workspace:site', 'plugin:plug', 'bundled:generic', 'bundled:zeta']);
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]?.file).toMatch(/broken\.defaults\.yaml$/);
    expect(findProfile(r.profiles, 'generic')?.source).toBe('bundled');
    expect(findProfile(r.profiles, 'mine.yaml')?.name).toBe('mine');
    expect(findProfile(r.profiles, plugin)?.name).toBe('plug');
    expect(findProfile(r.profiles, 'nope')).toBeUndefined();
  });
});
