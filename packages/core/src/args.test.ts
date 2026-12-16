import { describe, expect, it } from 'vitest';
import { buildArgs } from './args.js';
import type { ConversionRequest } from './types.js';

describe('buildArgs', () => {
  it('builds a deterministic argument vector in a fixed order', () => {
    const req: ConversionRequest = {
      input: 'doc.md',
      from: 'markdown',
      to: 'docx',
      output: 'doc.docx',
      profile: '/p/generic.yaml',
      filters: [{ path: '/f/a.lua', kind: 'lua' }],
      citeproc: true,
      bibliography: ['refs.bib'],
      csl: 'apa.csl',
      standalone: true,
      resourcePath: ['.', 'img'],
      metadata: { title: 'T', author: 'A' },
      variables: { z: '1', a: '2' },
      extraArgs: ['--toc'],
    };
    const a = buildArgs(req);
    expect(a.diagnostics).toEqual([]);
    expect(a.args).toEqual([
      '--defaults=/p/generic.yaml',
      '--from=markdown',
      '--to=docx',
      '--standalone',
      '--lua-filter=/f/a.lua',
      '--citeproc',
      '--bibliography=refs.bib',
      '--csl=apa.csl',
      `--resource-path=.${process.platform === 'win32' ? ';' : ':'}img`,
      '--metadata=author:A',
      '--metadata=title:T',
      '--variable=a:2',
      '--variable=z:1',
      '--toc',
      '--output=doc.docx',
      'doc.md',
    ]);
    expect(buildArgs(req).args).toEqual(a.args);
  });

  it('maps a PDF request to the engine and its intermediate format', () => {
    const a = buildArgs({ input: 'd.md', to: 'pdf', output: 'd.pdf', engine: 'xelatex' });
    expect(a.args).toContain('--to=latex');
    expect(a.args).toContain('--pdf-engine=xelatex');
    expect(a.args).toContain('--standalone');
    expect(a.diagnostics).toEqual([]);
  });

  it('defaults the PDF engine to typst', () => {
    const a = buildArgs({ input: 'd.md', to: 'pdf', output: 'd.pdf' });
    expect(a.args).toContain('--to=typst');
    expect(a.args).toContain('--pdf-engine=typst');
  });

  it('rejects a PDF request without a .pdf output', () => {
    expect(buildArgs({ input: 'd.md', to: 'pdf' }).diagnostics[0]?.message).toMatch(/output file ending in \.pdf/);
    expect(buildArgs({ input: 'd.md', to: 'pdf', output: 'd.html' }).diagnostics[0]?.message).toMatch(/must end in \.pdf/);
    expect(buildArgs({ input: 'd.md', to: 'pdf', output: 'd.pdf', engine: 'nope' }).diagnostics[0]?.message).toMatch(/Unknown PDF engine/);
  });

  it('refuses non-Lua filters unless trusted and allowed', () => {
    const py = { path: '/f/x.py', kind: 'python' as const, name: 'x', trusted: false };
    const refused = buildArgs({ input: 'd.md', to: 'html', filters: [py] });
    expect(refused.args.some((x) => x.startsWith('--filter='))).toBe(false);
    expect(refused.refusedFilters).toHaveLength(1);
    expect(refused.diagnostics[0]?.severity).toBe('warning');

    const stillRefused = buildArgs({ input: 'd.md', to: 'html', filters: [{ ...py, trusted: true }] });
    expect(stillRefused.refusedFilters).toHaveLength(1);

    const allowed = buildArgs({ input: 'd.md', to: 'html', filters: [{ ...py, trusted: true }] }, { allowExternalFilters: true });
    expect(allowed.args).toContain('--filter=/f/x.py');
    expect(allowed.refusedFilters).toHaveLength(0);
  });

  it('reads stdin when inputText is given and reports missing input', () => {
    const a = buildArgs({ inputText: '# hi', to: 'html' });
    expect(a.args).toEqual(['--to=html']);
    expect(buildArgs({ to: 'html' }).diagnostics[0]?.message).toMatch(/No input/);
    expect(buildArgs({ input: 'a', inputText: 'b', to: 'html' }).diagnostics[0]?.message).toMatch(/not both/);
  });

  it('drops extra arguments that contain line breaks', () => {
    const a = buildArgs({ input: 'd.md', to: 'html', extraArgs: ['--toc', 'bad\narg', ''] });
    expect(a.args).toContain('--toc');
    expect(a.args.some((x) => x.includes('\n'))).toBe(false);
    expect(a.diagnostics[0]?.severity).toBe('warning');
  });
});
