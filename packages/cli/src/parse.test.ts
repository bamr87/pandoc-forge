import { describe, expect, it } from 'vitest';
import { parseCli } from './parse.js';

describe('parseCli', () => {
  it('parses convert with options and pass-through args', () => {
    const c = parseCli(['convert', 'doc.md', '-t', 'docx', '-o', 'out.docx', '-p', 'generic', '-F', 'admonitions', '--filter', 'x.lua', '--bibliography', 'a.bib', '--trust', '--', '--toc', '--number-sections']);
    expect(c.command).toBe('convert');
    expect(c.positionals).toEqual(['doc.md']);
    expect(c.to).toBe('docx');
    expect(c.output).toBe('out.docx');
    expect(c.profile).toBe('generic');
    expect(c.filters).toEqual(['admonitions', 'x.lua']);
    expect(c.bibliography).toEqual(['a.bib']);
    expect(c.trust).toBe(true);
    expect(c.extraArgs).toEqual(['--toc', '--number-sections']);
    expect(c.citeproc).toBeUndefined();
  });
  it('parses batch, profiles and doctor', () => {
    const b = parseCli(['batch', 'docs', '--to', 'html', '--out-dir', 'build', '--ext', 'md, rst']);
    expect(b.command).toBe('batch');
    expect(b.outDir).toBe('build');
    expect(b.ext).toEqual(['md', 'rst']);
    expect(parseCli(['profiles', '--json']).json).toBe(true);
    expect(parseCli(['doctor', '--no-plugins']).plugins).toBe(false);
    expect(parseCli(['convert', 'a', '--no-citeproc']).citeproc).toBe(false);
    expect(parseCli(['convert', 'a', '--citeproc']).citeproc).toBe(true);
  });
  it('rejects unknown commands and options', () => {
    expect(() => parseCli(['frobnicate'])).toThrow(/unknown command/);
    expect(() => parseCli(['convert', '--bogus'])).toThrow();
    expect(() => parseCli(['convert', '--timeout', 'soon'])).toThrow(/milliseconds/);
    expect(parseCli([]).command).toBeUndefined();
    expect(parseCli(['-h']).help).toBe(true);
  });
});
