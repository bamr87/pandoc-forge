import { describe, expect, it } from 'vitest';
import { EXPORT_TARGETS, extensionForFormat, inputFormatForFile, listOutputFormats } from './formats.js';
import { createMockRunner } from './testing.js';

describe('formats', () => {
  it('lists output formats from pandoc and always includes pdf', async () => {
    const runner = createMockRunner().on((_f, a) => a[0] === '--list-output-formats', { stdout: 'html\ndocx\nmarkdown\n' });
    expect(await listOutputFormats(runner, 'pandoc')).toEqual(['docx', 'html', 'markdown', 'pdf']);
  });
  it('falls back to the static list when pandoc cannot answer', async () => {
    const runner = createMockRunner({ defaultResult: { exitCode: 2, stdout: '' } });
    const list = await listOutputFormats(runner, 'pandoc');
    expect(list).toContain('revealjs');
    expect(list).toContain('pdf');
  });
  it('maps formats to extensions and files to input formats', () => {
    expect(extensionForFormat('docx')).toBe('.docx');
    expect(extensionForFormat('gfm+yaml_metadata_block')).toBe('.md');
    expect(extensionForFormat('revealjs')).toBe('.html');
    expect(extensionForFormat('mystery')).toBe('.mystery');
    expect(inputFormatForFile('a/b.DOCX')).toBe('docx');
    expect(inputFormatForFile('x.md')).toBe('markdown');
    expect(inputFormatForFile('noext')).toBeUndefined();
  });
  it('offers the seven export targets', () => {
    expect(EXPORT_TARGETS.map((t) => t.id)).toEqual(['docx', 'pdf', 'epub', 'html', 'typst', 'latex', 'revealjs']);
  });
});
