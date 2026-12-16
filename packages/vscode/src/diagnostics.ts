import type { Diagnostic as ForgeDiagnostic } from '@pandoc-forge/core';
import * as vscode from 'vscode';

const severity = (s: ForgeDiagnostic['severity']): vscode.DiagnosticSeverity =>
  s === 'error' ? vscode.DiagnosticSeverity.Error : s === 'warning' ? vscode.DiagnosticSeverity.Warning : vscode.DiagnosticSeverity.Information;

/** Map core diagnostics to VS Code diagnostics anchored on the document (line/column are 1-based in pandoc). */
export function toVscodeDiagnostics(diags: ForgeDiagnostic[], document?: vscode.TextDocument): vscode.Diagnostic[] {
  return diags
    .filter((d) => d.severity !== 'info' || d.source === 'pandoc-forge')
    .map((d) => {
      const lineCount = document?.lineCount ?? Number.MAX_SAFE_INTEGER;
      const line = Math.min(Math.max((d.line ?? 1) - 1, 0), Math.max(lineCount - 1, 0));
      const col = Math.max((d.column ?? 1) - 1, 0);
      const lineText = document && line < document.lineCount ? document.lineAt(line).text : '';
      const start = new vscode.Position(line, Math.min(col, lineText.length));
      const end = new vscode.Position(line, d.line ? Math.max(lineText.length, start.character + 1) : lineText.length);
      const vd = new vscode.Diagnostic(new vscode.Range(start, end), d.message, severity(d.severity));
      vd.source = d.source === 'pandoc-forge' ? 'pandoc-forge' : `pandoc (${d.source})`;
      return vd;
    });
}

/** Publish diagnostics for a document, or clear them when there are none. */
export function publishDiagnostics(collection: vscode.DiagnosticCollection, uri: vscode.Uri, diags: ForgeDiagnostic[], document?: vscode.TextDocument): void {
  const mapped = toVscodeDiagnostics(diags, document);
  if (mapped.length) collection.set(uri, mapped);
  else collection.delete(uri);
}
