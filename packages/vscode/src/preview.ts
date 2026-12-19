import * as path from 'node:path';
import type { ConversionResult } from '@pandoc-forge/core';
import * as vscode from 'vscode';
import type { PandocService } from './pandocService.js';
import { debounce, escapeHtml, nonce } from './util.js';

const SKIP = /^(?:[a-z][a-z0-9+.-]*:|#|\/\/)/i;

/** Rewrite relative `src`/`href` values to webview URIs so local images load under the CSP. */
export function rewriteLocalResources(html: string, resolve: (relative: string) => string): string {
  return html.replace(/(\s(?:src|href|poster))=("|')([^"']*)\2/gi, (whole, attr: string, quote: string, value: string) => {
    if (!value || SKIP.test(value)) return whole;
    return `${attr}=${quote}${resolve(value)}${quote}`;
  });
}

export interface PreviewShell {
  body: string;
  cspSource: string;
  nonce: string;
  cssUri: string;
  title: string;
  status?: string;
}

/** The webview document: strict CSP (local resources + data: images, inline styles pandoc emits, one nonce'd script). */
export function buildPreviewHtml(p: PreviewShell): string {
  const csp = [
    `default-src 'none'`,
    `img-src ${p.cspSource} data: blob:`,
    `media-src ${p.cspSource}`,
    `font-src ${p.cspSource} data:`,
    `style-src ${p.cspSource} 'unsafe-inline'`,
    `script-src 'nonce-${p.nonce}'`,
  ].join('; ');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(p.title)}</title>
<link rel="stylesheet" href="${p.cssUri}">
</head>
<body>
${p.status ? `<div class="forge-status">${escapeHtml(p.status)}</div>` : ''}
<main id="forge-content">
${p.body}
</main>
<script nonce="${p.nonce}">
(function () {
  const vscode = acquireVsCodeApi();
  const state = vscode.getState() || {};
  if (typeof state.scrollY === 'number') window.scrollTo(0, state.scrollY);
  let t;
  window.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => vscode.setState({ scrollY: window.scrollY }), 100); });
})();
</script>
</body>
</html>`;
}

/** One preview panel per document, re-rendered on save and on debounced edits. */
export class PreviewManager implements vscode.Disposable {
  private readonly panels = new Map<string, { panel: vscode.WebviewPanel; render: ReturnType<typeof debounce<[]>>; abort?: AbortController }>();
  private readonly subs: vscode.Disposable[] = [];

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly service: PandocService,
  ) {
    this.subs.push(
      vscode.workspace.onDidChangeTextDocument((e) => this.panels.get(e.document.uri.toString())?.render()),
      vscode.workspace.onDidSaveTextDocument((d) => {
        const entry = this.panels.get(d.uri.toString());
        if (entry) {
          entry.render.cancel();
          void this.renderNow(d, entry.panel);
        }
      }),
      vscode.workspace.onDidCloseTextDocument((d) => this.panels.get(d.uri.toString())?.panel.dispose()),
    );
  }

  dispose(): void {
    for (const e of this.panels.values()) e.panel.dispose();
    for (const s of this.subs) s.dispose();
  }

  async open(document: vscode.TextDocument): Promise<void> {
    const key = document.uri.toString();
    const existing = this.panels.get(key);
    if (existing) {
      existing.panel.reveal(vscode.ViewColumn.Beside, true);
      return;
    }
    const docDir = vscode.Uri.file(path.dirname(document.uri.fsPath));
    const roots = [docDir, vscode.Uri.joinPath(this.context.extensionUri, 'media')];
    for (const f of vscode.workspace.workspaceFolders ?? []) roots.push(f.uri);
    const panel = vscode.window.createWebviewPanel('pandocForge.preview', `Preview ${path.basename(document.fileName)}`, { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true }, {
      enableScripts: true,
      localResourceRoots: roots,
      retainContextWhenHidden: true,
    });
    const debounceMs = this.service.config(document.uri).previewDebounceMs;
    const render = debounce(() => void this.renderNow(document, panel), debounceMs);
    this.panels.set(key, { panel, render });
    panel.onDidDispose(() => {
      render.cancel();
      this.panels.get(key)?.abort?.abort();
      this.panels.delete(key);
    });
    await this.renderNow(document, panel);
  }

  private async renderNow(document: vscode.TextDocument, panel: vscode.WebviewPanel): Promise<void> {
    const entry = this.panels.get(document.uri.toString());
    entry?.abort?.abort();
    const abort = new AbortController();
    if (entry) entry.abort = abort;
    const started = Date.now();
    const req = await this.service.buildRequest({ file: document.uri.fsPath, text: document.getText() }, 'html', undefined, { standalone: false, extraArgs: [...this.service.config(document.uri).extraArgs, '--mathml'] }, document.uri);
    const result = await this.service.run(req, { document, signal: abort.signal, quiet: true });
    if (abort.signal.aborted || !this.panels.has(document.uri.toString())) return;
    panel.webview.html = this.htmlFor(document, panel.webview, result, Date.now() - started);
  }

  private htmlFor(document: vscode.TextDocument, webview: vscode.Webview, result: ConversionResult | undefined, ms: number): string {
    const docDir = path.dirname(document.uri.fsPath);
    const cssUri = webview.asWebviewUri(vscode.Uri.joinPath(this.context.extensionUri, 'media', 'preview.css')).toString();
    let body: string;
    let status: string;
    if (!result) {
      body = `<p class="forge-error">pandoc is not available. Run <strong>Pandoc Forge: Doctor</strong>.</p>`;
      status = 'pandoc missing';
    } else if (result.ok) {
      body = rewriteLocalResources(result.output ?? '', (rel) => webview.asWebviewUri(vscode.Uri.file(path.resolve(docDir, rel))).toString());
      const warnings = result.diagnostics.filter((d) => d.severity === 'warning').length;
      status = `rendered in ${ms} ms${warnings ? ` · ${warnings} warning${warnings > 1 ? 's' : ''}` : ''}`;
    } else {
      const errors = result.diagnostics.filter((d) => d.severity === 'error').map((d) => escapeHtml(`${d.line ? `line ${d.line}: ` : ''}${d.message}`));
      body = `<pre class="forge-error">${errors.join('\n') || 'pandoc failed'}</pre>`;
      status = 'pandoc failed';
    }
    return buildPreviewHtml({ body, cspSource: webview.cspSource, nonce: nonce(), cssUri, title: `Preview ${path.basename(document.fileName)}`, status });
  }
}
