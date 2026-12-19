import { describe, expect, it } from 'vitest';
import { formatDiagnostic, parsePandocStderr } from './diagnostics.js';

describe('parsePandocStderr', () => {
  it('parses warnings with locations', () => {
    const d = parsePandocStderr('[WARNING] Duplicate link reference \'[a]\' at "doc.md" line 12 column 1\n[WARNING] Could not fetch resource img.png: replacing image with description\n', 0);
    expect(d).toHaveLength(2);
    expect(d[0]).toMatchObject({ severity: 'warning', file: 'doc.md', line: 12, column: 1, source: 'pandoc' });
    expect(d[1]).toMatchObject({ severity: 'warning', message: expect.stringMatching(/Could not fetch resource/) });
    expect(d[1]?.line).toBeUndefined();
  });

  it('parses parsec errors with line and column and a continuation', () => {
    const d = parsePandocStderr('Error at "source" (line 3, column 5):\nunexpected end of input\nexpecting "}"\n', 64, 'doc.md');
    expect(d).toHaveLength(1);
    expect(d[0]).toMatchObject({ severity: 'error', file: 'doc.md', line: 3, column: 5 });
    expect(d[0]?.message).toMatch(/unexpected end of input expecting "}"/);
  });

  it('parses filter, Lua and PDF engine failures', () => {
    const d = parsePandocStderr(
      'Error running filter /x/bad.lua:\n/x/bad.lua:7: attempt to index a nil value\nstack traceback:\n\t[C]: in ?\n',
      83,
    );
    expect(d[0]).toMatchObject({ severity: 'error', source: 'filter', file: '/x/bad.lua' });
    expect(d[0]?.message).toMatch(/attempt to index a nil value/);

    const lua = parsePandocStderr('Error running Lua:\nsomething broke\n', 83);
    expect(lua[0]).toMatchObject({ severity: 'error', source: 'filter' });

    const pdf = parsePandocStderr('Error producing PDF.\n! LaTeX Error: File `foo.sty\' not found.\n', 43);
    expect(pdf[0]).toMatchObject({ severity: 'error', source: 'pdf-engine' });
    expect(pdf[0]?.message).toMatch(/foo\.sty/);
  });

  it('parses I/O and format errors', () => {
    const d = parsePandocStderr('pandoc: missing.md: withBinaryFile: does not exist (No such file or directory)\n', 1);
    expect(d[0]).toMatchObject({ severity: 'error', file: 'missing.md' });
    expect(d[0]?.message).toMatch(/does not exist/);
    const f = parsePandocStderr('Unknown output format bogus\n', 21);
    expect(f[0]).toMatchObject({ severity: 'error', message: 'Unknown output format bogus' });
  });

  it('turns leftovers into one diagnostic whose severity follows the exit code', () => {
    const ok = parsePandocStderr('something informational\n', 0);
    expect(ok[0]?.severity).toBe('info');
    const bad = parsePandocStderr('YAML parse exception at line 2, column 1:\nmapping values are not allowed\n', 5, 'doc.md');
    expect(bad[0]).toMatchObject({ severity: 'error', line: 2, column: 1, file: 'doc.md' });
    const silent = parsePandocStderr('', 3);
    expect(silent[0]?.message).toMatch(/exited with code 3/);
    expect(parsePandocStderr('', 0)).toEqual([]);
  });

  it('routes citeproc warnings to their own source', () => {
    const d = parsePandocStderr('[WARNING] Citeproc: citation doe2020 not found\n', 0);
    expect(d[0]).toMatchObject({ severity: 'warning', source: 'citeproc' });
  });

  it('formats a diagnostic for a terminal', () => {
    expect(formatDiagnostic({ severity: 'error', message: 'boom', file: 'a.md', line: 2, column: 3, source: 'pandoc', raw: '' })).toBe('a.md:2:3: error: boom');
    expect(formatDiagnostic({ severity: 'warning', message: 'w', source: 'pandoc', raw: '' })).toBe('warning: w');
  });
});
