import * as path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { debounce, escapeHtml, numberedSibling, outputPathFor } from './util.js';

const p = (s: string): string => s.split('/').join(path.sep);

describe('outputPathFor', () => {
  it('writes beside the source by default', () => {
    expect(outputPathFor(p('/w/docs/a.md'), '.docx', '')).toBe(p('/w/docs/a.docx'));
  });
  it('substitutes variables and resolves relative directories against the workspace', () => {
    expect(outputPathFor(p('/w/docs/a.md'), '.pdf', '${workspaceFolder}/out', p('/w'))).toBe(p('/w/out/a.pdf'));
    expect(outputPathFor(p('/w/docs/a.md'), '.pdf', '${fileDirname}/build', p('/w'))).toBe(p('/w/docs/build/a.pdf'));
    expect(outputPathFor(p('/w/docs/a.md'), '.html', 'dist/${fileBasenameNoExtension}', p('/w'))).toBe(p('/w/dist/a/a.html'));
    expect(outputPathFor(p('/w/docs/a.md'), '.html', 'dist')).toBe(p('/w/docs/dist/a.html'));
  });
  it('numbers siblings and escapes html', () => {
    expect(numberedSibling(p('/w/a.docx'), 2)).toBe(p('/w/a (2).docx'));
    expect(escapeHtml('<a href="x">&</a>')).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;');
  });
});

describe('debounce', () => {
  it('collapses calls and can be cancelled', () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const d = debounce(fn, 100);
    d();
    d();
    vi.advanceTimersByTime(99);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(1);
    d();
    d.cancel();
    vi.advanceTimersByTime(200);
    expect(fn).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
