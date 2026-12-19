import { mkdir } from 'node:fs/promises';
import * as path from 'node:path';
import { BATCH_EXTENSIONS, extensionForFormat, walkFiles } from '@pandoc-forge/core';
import * as vscode from 'vscode';
import type { PandocService } from '../pandocService.js';
import { outputPathFor } from '../util.js';
import { pickFormat } from './convert.js';

/** Convert every document in a folder (explorer context menu) with progress and cancellation. */
export async function batchConvert(service: PandocService, uri?: vscode.Uri): Promise<void> {
  let folder = uri?.scheme === 'file' ? uri : undefined;
  if (!folder) {
    const picked = await vscode.window.showOpenDialog({ canSelectFiles: false, canSelectFolders: true, canSelectMany: false, openLabel: 'Batch convert' });
    folder = picked?.[0];
  }
  if (!folder) return;
  if (!(await service.ensurePandoc())) return;
  const to = await pickFormat(service, 'Convert every document in the folder to…');
  if (!to) return;
  const ext = extensionForFormat(to);
  const files = await walkFiles(folder.fsPath, { match: (f) => BATCH_EXTENSIONS.includes(path.extname(f).toLowerCase()) && !f.endsWith(ext) });
  if (!files.length) {
    void vscode.window.showInformationMessage('Pandoc Forge: no convertible documents in that folder.');
    return;
  }
  const confirm = await vscode.window.showInformationMessage(`Pandoc Forge: convert ${files.length} file${files.length > 1 ? 's' : ''} to ${to}?`, { modal: true }, 'Convert');
  if (confirm !== 'Convert') return;
  const cfg = service.config(folder);
  const wsFolder = vscode.workspace.getWorkspaceFolder(folder)?.uri.fsPath;
  let done = 0;
  let failed = 0;
  await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: `Pandoc Forge: batch → ${to}`, cancellable: true }, async (progress, token) => {
    for (const file of files) {
      if (token.isCancellationRequested) break;
      progress.report({ message: `${done + failed + 1}/${files.length} ${path.basename(file)}`, increment: 100 / files.length });
      const output = outputPathFor(file, ext, cfg.outputDirectory, wsFolder);
      await mkdir(path.dirname(output), { recursive: true });
      const req = await service.buildRequest({ file }, to, output, { standalone: true }, vscode.Uri.file(file));
      const result = await service.run(req, { uri: vscode.Uri.file(file), token });
      if (result?.ok) done++;
      else if (!result?.cancelled) failed++;
    }
  });
  const summary = `Pandoc Forge: ${done} converted${failed ? `, ${failed} failed` : ''}${done + failed < files.length ? `, ${files.length - done - failed} skipped (cancelled)` : ''}.`;
  if (failed) {
    const choice = await vscode.window.showWarningMessage(summary, 'Show Output');
    if (choice) service.output.show(true);
  } else {
    void vscode.window.showInformationMessage(summary);
  }
}
