import { stat } from 'node:fs/promises';
import * as path from 'node:path';
import { IMPORT_EXTENSIONS, inputFormatForFile } from '@pandoc-forge/core';
import * as vscode from 'vscode';
import type { PandocService } from '../pandocService.js';
import { numberedSibling } from '../util.js';

/** Import docx/HTML/ODT/EPUB (and other rich sources) into Markdown next to the source, extracting media. */
export async function importDocument(service: PandocService, uri?: vscode.Uri): Promise<void> {
  let source = uri?.scheme === 'file' ? uri : undefined;
  if (!source) {
    const picked = await vscode.window.showOpenDialog({
      canSelectMany: false,
      openLabel: 'Import',
      filters: { Documents: IMPORT_EXTENSIONS.map((e) => e.slice(1)), 'All files': ['*'] },
    });
    source = picked?.[0];
  }
  if (!source) return;
  if (!(await service.ensurePandoc())) return;
  const from = inputFormatForFile(source.fsPath);
  const base = path.basename(source.fsPath, path.extname(source.fsPath));
  const dir = path.dirname(source.fsPath);
  let output = path.join(dir, `${base}.md`);
  for (let n = 2; n < 100; n++) {
    try {
      await stat(output);
      output = numberedSibling(path.join(dir, `${base}.md`), n);
    } catch {
      break;
    }
  }
  const mediaDir = `${path.basename(output, '.md')}-media`;
  await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: `Pandoc Forge: importing ${path.basename(source.fsPath)}…`, cancellable: true }, async (_p, token) => {
    const req = await service.buildRequest({ file: source.fsPath }, 'gfm', output, {
      from,
      standalone: true,
      extractMedia: mediaDir,
      cwd: dir,
      profile: undefined,
      filters: [],
      extraArgs: ['--wrap=none'],
    }, source);
    const result = await service.run(req, { uri: source, token });
    if (!result) return;
    if (result.ok) {
      const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(output));
      await vscode.window.showTextDocument(doc);
      void vscode.window.showInformationMessage(`Pandoc Forge: imported to ${path.basename(output)} (media in ${mediaDir}/)`);
    } else if (!result.cancelled) {
      const choice = await vscode.window.showErrorMessage('Pandoc Forge: import failed.', 'Show Output');
      if (choice) service.output.show(true);
    }
  });
}
