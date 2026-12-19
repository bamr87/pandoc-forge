import { beforeEach, describe, expect, it } from 'vitest';
import { __mock, DiagnosticSeverity, languages, TextDocumentMock, Uri } from './test/mocks/vscode.js';
import { publishDiagnostics, toVscodeDiagnostics } from './diagnostics.js';

beforeEach(() => __mock.reset());

describe('toVscodeDiagnostics', () => {
  it('maps severities and anchors on 0-based positions clamped to the document', () => {
    const doc = new TextDocumentMock('/w/a.md', 'line one\nline two\n');
    const out = toVscodeDiagnostics(
      [
        { severity: 'error', message: 'bad', line: 2, column: 6, source: 'pandoc', raw: '' },
        { severity: 'warning', message: 'meh', line: 99, column: 1, source: 'citeproc', raw: '' },
        { severity: 'info', message: 'fyi', source: 'pandoc', raw: '' },
        { severity: 'info', message: 'cancelled', source: 'pandoc-forge', raw: '' },
      ],
      doc as never,
    );
    expect(out).toHaveLength(3);
    expect(out[0]?.severity).toBe(DiagnosticSeverity.Error);
    expect(out[0]?.range.start.line).toBe(1);
    expect(out[0]?.range.start.character).toBe(5);
    expect(out[0]?.source).toBe('pandoc (pandoc)');
    expect(out[1]?.range.start.line).toBe(2);
    expect(out[2]?.severity).toBe(DiagnosticSeverity.Information);
    expect(out[2]?.source).toBe('pandoc-forge');
  });
  it('publishes and clears', () => {
    const coll = languages.createDiagnosticCollection('x');
    const uri = Uri.file('/w/a.md');
    publishDiagnostics(coll as never, uri as never, [{ severity: 'error', message: 'e', source: 'pandoc', raw: '' }]);
    expect(__mock.diagnostics.get(uri.toString())).toHaveLength(1);
    publishDiagnostics(coll as never, uri as never, []);
    expect(__mock.diagnostics.has(uri.toString())).toBe(false);
  });
});
