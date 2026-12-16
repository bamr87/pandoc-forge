import * as vscode from 'vscode';
import { batchConvert } from './commands/batch.js';
import { convertDocument, convertSelection } from './commands/convert.js';
import { runDoctor } from './commands/doctor.js';
import { exportTo } from './commands/export.js';
import { selectFilters } from './commands/filters.js';
import { importDocument } from './commands/import.js';
import { selectProfile } from './commands/profiles.js';
import { PandocService } from './pandocService.js';
import { PreviewManager } from './preview.js';
import { createStatusBar } from './statusBar.js';
import { LIMITED_MODE_MESSAGE } from './trust.js';

export function activate(context: vscode.ExtensionContext): void {
  const output = vscode.window.createOutputChannel('Pandoc Forge');
  const diagnostics = vscode.languages.createDiagnosticCollection('pandoc-forge');
  const service = new PandocService(context, output, diagnostics);
  const preview = new PreviewManager(context, service);
  context.subscriptions.push(output, diagnostics, service, preview, createStatusBar(service));

  const guard = (fn: (...args: unknown[]) => Promise<void>) => async (...args: unknown[]): Promise<void> => {
    try {
      await fn(...args);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      output.appendLine(`error: ${message}`);
      const choice = await vscode.window.showErrorMessage(`Pandoc Forge: ${message}`, 'Show Output');
      if (choice) output.show(true);
    }
  };
  const uriArg = (a: unknown): vscode.Uri | undefined => (a instanceof vscode.Uri ? a : undefined);

  context.subscriptions.push(
    vscode.commands.registerCommand('pandocForge.convert', guard((a) => convertDocument(service, uriArg(a)))),
    vscode.commands.registerCommand('pandocForge.convertSelection', guard(() => convertSelection(service))),
    vscode.commands.registerCommand('pandocForge.import', guard((a) => importDocument(service, uriArg(a)))),
    vscode.commands.registerCommand('pandocForge.batchConvert', guard((a) => batchConvert(service, uriArg(a)))),
    vscode.commands.registerCommand('pandocForge.openPreview', guard(async (a) => {
      const uri = uriArg(a) ?? vscode.window.activeTextEditor?.document.uri;
      if (!uri) {
        void vscode.window.showWarningMessage('Pandoc Forge: open a document to preview.');
        return;
      }
      const doc = await vscode.workspace.openTextDocument(uri);
      await preview.open(doc);
    })),
    vscode.commands.registerCommand('pandocForge.selectProfile', guard(() => selectProfile(service))),
    vscode.commands.registerCommand('pandocForge.selectFilters', guard(() => selectFilters(service))),
    vscode.commands.registerCommand('pandocForge.doctor', guard(() => runDoctor(service))),
    vscode.commands.registerCommand('pandocForge.showOutput', () => output.show(true)),
  );
  for (const id of ['docx', 'pdf', 'epub', 'html', 'typst', 'latex', 'revealjs']) {
    context.subscriptions.push(vscode.commands.registerCommand(`pandocForge.export.${id}`, guard((a) => exportTo(service, id, uriArg(a)))));
  }

  if (!vscode.workspace.isTrusted) output.appendLine(LIMITED_MODE_MESSAGE);
  void service.locate().then((loc) => {
    output.appendLine(loc.found ? `pandoc ${loc.info.version} at ${loc.info.path} (via ${loc.info.source})` : `pandoc not found: ${loc.reason}`);
  });
}

export function deactivate(): void {
  // Disposables registered on the context are disposed by VS Code.
}
