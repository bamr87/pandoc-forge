import { beforeEach, describe, expect, it } from 'vitest';
import { __mock } from './test/mocks/vscode.js';
import { readConfig } from './config.js';

beforeEach(() => __mock.reset());

describe('readConfig', () => {
  it('returns documented defaults when nothing is set', () => {
    const c = readConfig();
    expect(c).toEqual({
      pandocPath: '',
      pdfEngine: 'typst',
      defaultProfile: '',
      luaFilters: [],
      bibliography: [],
      csl: '',
      citeproc: 'auto',
      outputDirectory: '',
      extraArgs: [],
      previewDebounceMs: 500,
      trustPlugins: [],
      timeoutMs: 120000,
    });
  });
  it('reads and sanitises values', () => {
    Object.assign(__mock.config, {
      'pandocForge.pandocPath': ' /opt/homebrew/bin/pandoc ',
      'pandocForge.pdfEngine': 'xelatex',
      'pandocForge.luaFilters': ['admonitions', 3, ''],
      'pandocForge.citeproc': 'bogus',
      'pandocForge.preview.debounceMs': 10,
      'pandocForge.timeoutMs': 5000,
      'pandocForge.extraArgs': ['--toc'],
      'pandocForge.trustPlugins': ['*'],
    });
    const c = readConfig();
    expect(c.pandocPath).toBe('/opt/homebrew/bin/pandoc');
    expect(c.pdfEngine).toBe('xelatex');
    expect(c.luaFilters).toEqual(['admonitions']);
    expect(c.citeproc).toBe('auto');
    expect(c.previewDebounceMs).toBe(500);
    expect(c.timeoutMs).toBe(5000);
    expect(c.extraArgs).toEqual(['--toc']);
    expect(c.trustPlugins).toEqual(['*']);
  });
});
