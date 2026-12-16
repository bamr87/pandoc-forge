import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { createMockRunner } from '@pandoc-forge/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { __mock, languages, makeContext, TextDocumentMock, Uri, window, workspace } from './test/mocks/vscode.js';
import { PandocService } from './pandocService.js';

let dir: string;
let bundled: string;
let ws: string;

async function makeService(runner = createMockRunner({ pandocVersion: '3.14' })): Promise<PandocService> {
  const ctx = makeContext(path.join(dir, 'ext'));
  const output = window.createOutputChannel('Pandoc Forge');
  const diags = languages.createDiagnosticCollection('pandoc-forge');
  return new PandocService(ctx as never, output as never, diags as never, { runner, bundledRoot: bundled });
}

beforeEach(async () => {
  __mock.reset();
  dir = await mkdtemp(path.join(tmpdir(), 'forge-vscode-'));
  bundled = path.join(dir, 'bundled');
  ws = path.join(dir, 'ws');
  await mkdir(path.join(bundled, 'profiles'), { recursive: true });
  await mkdir(path.join(bundled, 'filters'), { recursive: true });
  await mkdir(path.join(ws, '.pandoc-forge', 'filters'), { recursive: true });
  await writeFile(path.join(bundled, 'profiles', 'generic.yaml'), '# name: generic\nstandalone: true\n');
  await writeFile(path.join(bundled, 'filters', 'admonitions.lua'), '-- f');
  await writeFile(path.join(ws, '.pandoc-forge', 'filters', 'mine.lua'), '-- m');
  await writeFile(path.join(ws, 'doc.md'), '---\ntitle: x\nbibliography: refs.bib\n---\n\nHi\n');
  __mock.folders = [{ uri: Uri.file(ws), name: 'ws', index: 0 }];
  // pandoc is not installed on developer machines: point the setting at a file that exists so the
  // configured-path candidate is tried, and let the mock runner answer `--version`.
  __mock.config['pandocForge.pandocPath'] = process.execPath;
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('PandocService', () => {
  it('locates pandoc once and caches until the configuration changes', async () => {
    const runner = createMockRunner({ pandocVersion: '3.14' });
    const s = await makeService(runner);
    const a = await s.locate();
    const b = await s.locate();
    expect(a.found && a.info.version).toBe('3.14');
    expect(b).toBe(a);
    const versionCalls = runner.calls.filter((c) => c.args[0] === '--version').length;
    workspace.__fireConfigChange();
    await s.locate();
    expect(runner.calls.filter((c) => c.args[0] === '--version').length).toBeGreaterThan(versionCalls);
  });

  it('shows install help instead of throwing when pandoc is missing', async () => {
    const s = await makeService(createMockRunner({ pandocVersion: null }));
    __mock.config['pandocForge.pandocPath'] = '';
    __mock.messageAnswer = 'Install help';
    const info = await s.ensurePandoc();
    expect(info).toBeUndefined();
    expect(__mock.messages[0]?.kind).toBe('error');
    expect(__mock.messages[0]?.message).toMatch(/No working pandoc/);
    expect(__mock.opened).toContain('https://pandoc.org/installing.html');
  });

  it('builds a request with the active profile, selected filters, citeproc from front matter and the PDF engine', async () => {
    const s = await makeService();
    await s.setActiveProfile('generic');
    await s.setActiveFilters(['admonitions', path.join(ws, '.pandoc-forge', 'filters', 'mine.lua')]);
    __mock.config['pandocForge.pdfEngine'] = 'xelatex';
    __mock.config['pandocForge.extraArgs'] = ['--toc'];
    const req = await s.buildRequest({ file: path.join(ws, 'doc.md') }, 'pdf', path.join(ws, 'doc.pdf'));
    expect(req.profile).toBe(path.join(bundled, 'profiles', 'generic.yaml'));
    expect(req.filters?.map((f) => f.name)).toEqual(['admonitions', path.join('.pandoc-forge', 'filters', 'mine.lua')]);
    expect(req.citeproc).toBe(true);
    expect(req.engine).toBe('xelatex');
    expect(req.extraArgs).toEqual(['--toc']);
    expect(req.cwd).toBe(ws);
  });

  it('runs no filters and no plugins in an untrusted workspace', async () => {
    __mock.trusted = false;
    const s = await makeService();
    await s.setActiveFilters(['admonitions']);
    __mock.config['pandocForge.luaFilters'] = ['admonitions'];
    const req = await s.buildRequest({ file: path.join(ws, 'doc.md') }, 'html', undefined);
    expect(req.filters).toEqual([]);
    expect(await s.plugins()).toEqual([]);
    expect((await s.availableFilters()).every((f) => f.source === 'bundled')).toBe(true);
    expect(__mock.outputs['Pandoc Forge']?.some((l) => /limited mode/.test(l))).toBe(true);
  });

  it('runs a conversion, logs the exact command and publishes diagnostics on the document', async () => {
    const runner = createMockRunner({ pandocVersion: '3.14' }).on(
      (_f, args) => args.includes('--to=html'),
      { exitCode: 0, stdout: '<p>Hi</p>', stderr: '[WARNING] Could not fetch resource x.png at "doc.md" line 6 column 1\n' },
    );
    const s = await makeService(runner);
    const doc = new TextDocumentMock(path.join(ws, 'doc.md'), 'a\nb\nc\nd\ne\nf\n');
    const req = await s.buildRequest({ file: doc.fileName, text: doc.getText() }, 'html', undefined);
    const result = await s.run(req, { document: doc as never });
    expect(result?.ok).toBe(true);
    expect(result?.output).toBe('<p>Hi</p>');
    const log = __mock.outputs['Pandoc Forge'] ?? [];
    expect(log.some((l) => l.startsWith('$ ') && l.includes('--to=html'))).toBe(true);
    expect(__mock.diagnostics.get(doc.uri.toString())).toHaveLength(1);
    expect(__mock.diagnostics.get(doc.uri.toString())?.[0]?.range.start.line).toBe(5);
    expect(runner.calls.at(-1)?.options.stdin).toBe(doc.getText());
  });

  it('produces a doctor report', async () => {
    const s = await makeService();
    const { report, text } = await s.doctorReport();
    expect(report.pandoc.found).toBe(true);
    expect(report.profiles.map((p) => p.name)).toContain('generic');
    expect(report.bundledFilters).toEqual(['admonitions']);
    expect(text).toMatch(/Pandoc Forge doctor/);
  });
});
