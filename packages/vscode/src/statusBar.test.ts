import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { createMockRunner } from '@pandoc-forge/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PandocService } from './pandocService.js';
import { createStatusBar } from './statusBar.js';
import { __mock, languages, makeContext, window } from './test/mocks/vscode.js';

let dir: string;
beforeEach(async () => {
  __mock.reset();
  dir = await mkdtemp(path.join(tmpdir(), 'forge-status-'));
  await mkdir(path.join(dir, 'bundled', 'profiles'), { recursive: true });
  await mkdir(path.join(dir, 'bundled', 'filters'), { recursive: true });
  await writeFile(path.join(dir, 'bundled', 'profiles', 'generic.yaml'), '# name: generic\nstandalone: true\n');
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 20));

function service(version: string | null): PandocService {
  const ctx = makeContext(path.join(dir, 'ext'));
  return new PandocService(ctx as never, window.createOutputChannel('Pandoc Forge') as never, languages.createDiagnosticCollection('x') as never, {
    runner: createMockRunner({ pandocVersion: version }),
    bundledRoot: path.join(dir, 'bundled'),
  });
}

describe('status bar', () => {
  it('shows the pandoc version and active profile and opens the profile picker', async () => {
    __mock.config['pandocForge.pandocPath'] = process.execPath;
    __mock.config['pandocForge.defaultProfile'] = 'generic';
    const s = service('3.14');
    const bar = createStatusBar(s);
    await flush();
    const item = __mock.statusItems[0]!;
    expect(item.shown).toBe(true);
    expect(item.text).toBe('$(book) pandoc 3.14 · generic');
    expect(item.command).toBe('pandocForge.selectProfile');
    await s.setActiveProfile(undefined);
    __mock.config['pandocForge.defaultProfile'] = '';
    await flush();
    expect(item.text).toBe('$(book) pandoc 3.14 · no profile');
    bar.dispose();
  });

  it('warns when pandoc is missing and when the workspace is untrusted', async () => {
    __mock.trusted = false;
    __mock.config['pandocForge.pandocPath'] = process.execPath;
    const ok = service('3.14');
    createStatusBar(ok);
    await flush();
    expect(__mock.statusItems[0]!.text).toMatch(/\(limited\)$/);

    __mock.config['pandocForge.pandocPath'] = '';
    const missing = service(null);
    createStatusBar(missing);
    await flush();
    const item = __mock.statusItems[1]!;
    expect(item.text).toBe('$(warning) pandoc missing');
    expect(item.command).toBe('pandocForge.doctor');
    expect(item.backgroundColor).toBeDefined();
  });
});
