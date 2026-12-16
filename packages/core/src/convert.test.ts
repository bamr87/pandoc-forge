import { describe, expect, it } from 'vitest';
import { convert } from './convert.js';
import { createMockRunner } from './testing.js';

describe('convert', () => {
  it('runs pandoc with the built args and captures stdout', async () => {
    const runner = createMockRunner().on(
      (_f, args) => args.includes('--to=html'),
      { stdout: '<p>hi</p>\n', stderr: '[WARNING] something minor\n' },
    );
    const r = await convert({ inputText: 'hi', to: 'html' }, { pandoc: '/usr/bin/pandoc', runner });
    expect(r.ok).toBe(true);
    expect(r.output).toBe('<p>hi</p>\n');
    expect(r.diagnostics).toHaveLength(1);
    expect(r.diagnostics[0]?.severity).toBe('warning');
    expect(runner.calls[0]?.options.stdin).toBe('hi');
    expect(r.command).toEqual(['/usr/bin/pandoc', '--to=html']);
  });

  it('reports pandoc failures as diagnostics, not exceptions', async () => {
    const runner = createMockRunner({ defaultResult: { exitCode: 64, stderr: 'Error at "source" (line 1, column 2):\nunexpected "x"\n' } });
    const r = await convert({ input: '/w/doc.md', to: 'docx', output: 'doc.docx' }, { pandoc: '/usr/bin/pandoc', runner });
    expect(r.ok).toBe(false);
    expect(r.exitCode).toBe(64);
    expect(r.diagnostics[0]).toMatchObject({ severity: 'error', line: 1, column: 2, file: 'doc.md' });
    expect(r.outputPath).toBeUndefined();
    expect(runner.calls[0]?.options.cwd).toBe('/w');
  });

  it('does not run pandoc when the request is invalid', async () => {
    const runner = createMockRunner();
    const r = await convert({ input: 'd.md', to: 'pdf' }, { pandoc: '/usr/bin/pandoc', runner });
    expect(r.ok).toBe(false);
    expect(runner.calls).toHaveLength(0);
    expect(r.diagnostics[0]?.source).toBe('pandoc-forge');
  });

  it('reports a timeout and a spawn failure', async () => {
    const timeout = createMockRunner({ defaultResult: { exitCode: null, timedOut: true } });
    const t = await convert({ inputText: 'x', to: 'html' }, { pandoc: 'pandoc', runner: timeout, timeoutMs: 5 });
    expect(t.ok).toBe(false);
    expect(t.timedOut).toBe(true);
    expect(t.diagnostics.some((d) => /timed out after 5 ms/.test(d.message))).toBe(true);

    const gone = createMockRunner({ defaultResult: { exitCode: null, spawnError: 'ENOENT: spawn pandoc ENOENT' } });
    const g = await convert({ inputText: 'x', to: 'html' }, { pandoc: 'pandoc', runner: gone });
    expect(g.ok).toBe(false);
    expect(g.diagnostics[0]?.message).toMatch(/Could not start pandoc/);
  });

  it('honours an already-aborted signal as a cancellation', async () => {
    const runner = createMockRunner();
    const ac = new AbortController();
    ac.abort();
    const r = await convert({ inputText: 'x', to: 'html' }, { pandoc: 'pandoc', runner, signal: ac.signal });
    expect(r.cancelled).toBe(true);
    expect(r.ok).toBe(false);
  });

  it('resolves the output path on success', async () => {
    const runner = createMockRunner();
    const r = await convert({ input: '/w/doc.md', to: 'docx', output: 'out/doc.docx' }, { pandoc: 'pandoc', runner });
    expect(r.ok).toBe(true);
    expect(r.outputPath?.replace(/\\/g, '/')).toBe('/w/out/doc.docx');
  });
});
