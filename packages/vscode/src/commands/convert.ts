import { stat } from 'node:fs/promises';
import * as path from 'node:path';
import { extensionForFormat } from '@pandoc-forge/core';
import * as vscode from 'vscode';
import type { PandocService } from '../pandocService.js';
import { numberedSibling, outputPathFor } from '../util.js';

/** Pick an output format from `pandoc --list-output-formats` (static fallback inside the core). */
export async function pickFormat(service: PandocService, placeHolder = 'Output format'): Promise<string | undefined> {
  const formats = await service.outputFormats();
  if (!formats.length) return undefined;
  const favourites = ['docx', 'pdf', 'html', 'gfm', 'markdown', 'epub', 'latex', 'typst', 'revealjs', 'rst', 'odt', 'pptx'];
  const items: vscode.QuickPickItem[] = [
    ...favourites.filter((f) => formats.includes(f)).map((f) => ({ label: f, description: 'common' })),
    { label: 'all formats', kind: vscode.QuickPickItemKind.Separator },
    ...formats.map((f) => ({ label: f })),
  ];
  const picked = await vscode.window.showQuickPick(items, { placeHolder, matchOnDescription: true });
  return picked?.label;
}

/** Choose a non-colliding output path, or ask when the user wants to. */
export async function chooseOutput(input: string, to: string, service: PandocService, ask: boolean): Promise<string | undefined> {
  const cfg = service.config(vscode.Uri.file(input));
  const folder = vscode.workspace.getWorkspaceFolder(vscode.Uri.file(input))?.uri.fsPath;
  let out = outputPathFor(input, extensionForFormat(to), cfg.outputDirectory, folder);
  if (path.resolve(out) === path.resolve(input)) out = numberedSibling(out, 2);
  if (ask) {
    const picked = await vscode.window.showSaveDialog({ defaultUri: vscode.Uri.file(out), saveLabel: 'Convert' });
    return picked?.fsPath;
  }
  for (let n = 2; n < 100; n++) {
    try {
      await stat(out);
      out = numberedSibling(outputPathFor(input, extensionForFormat(to), cfg.outputDirectory, folder), n);
    } catch {
      break;
    }
  }
  return out;
}

export async function convertDocument(service: PandocService, uri?: vscode.Uri, presetTo?: string): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  const target = uri ?? editor?.document.uri;
  if (!target || target.scheme !== 'file') {
    void vscode.window.showWarningMessage('Pandoc Forge: open or select a file on disk to convert.');
    return;
  }
  if (!(await service.ensurePandoc())) return;
  const to = presetTo ?? (await pickFormat(service));
  if (!to) return;
  const document = editor?.document.uri.toString() === target.toString() ? editor.document : vscode.workspace.textDocuments.find((d) => d.uri.toString() === target.toString());
  if (document?.isDirty) await document.save();
  const output = await chooseOutput(target.fsPath, to, service, false);
  if (!output) return;
  await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: `Pandoc Forge: converting to ${to}…`, cancellable: true }, async (_progress, token) => {
    const req = await service.buildRequest({ file: target.fsPath }, to, output, { standalone: true }, target);
    const result = await service.run(req, { document, uri: target, token });
    if (!result) return;
    if (result.ok) {
      const choice = await vscode.window.showInformationMessage(`Pandoc Forge: wrote ${path.basename(output)}`, 'Open', 'Reveal');
      if (choice === 'Open') void vscode.commands.executeCommand('vscode.open', vscode.Uri.file(output));
      else if (choice === 'Reveal') void vscode.commands.executeCommand('revealFileInOS', vscode.Uri.file(output));
    } else if (!result.cancelled) {
      const first = result.diagnostics.find((d) => d.severity === 'error');
      const choice = await vscode.window.showErrorMessage(`Pandoc Forge: conversion failed${first ? `: ${first.message}` : ''}`, 'Show Output', 'Problems');
      if (choice === 'Show Output') service.output.show(true);
      else if (choice === 'Problems') void vscode.commands.executeCommand('workbench.actions.view.problems');
    }
  });
}

export async function convertSelection(service: PandocService): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  if (!editor || editor.selection.isEmpty) {
    void vscode.window.showWarningMessage('Pandoc Forge: select some text first.');
    return;
  }
  if (!(await service.ensurePandoc())) return;
  const to = await pickFormat(service, 'Convert the selection to…');
  if (!to) return;
  const text = editor.document.getText(editor.selection);
  const file = editor.document.uri.scheme === 'file' ? editor.document.uri.fsPath : path.join(vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? process.cwd(), 'untitled.md');
  const inputFormat = editor.document.languageId === 'markdown' ? 'markdown' : editor.document.languageId === 'restructuredtext' ? 'rst' : editor.document.languageId === 'html' ? 'html' : editor.document.languageId === 'latex' ? 'latex' : editor.document.languageId === 'typst' ? 'typst' : editor.document.languageId === 'org' ? 'org' : 'markdown';
  const binary = ['docx', 'odt', 'epub', 'pptx', 'pdf', 'epub2', 'epub3'].includes(to);
  if (binary) {
    const output = await chooseOutput(file, to, service, true);
    if (!output) return;
    const req = await service.buildRequest({ file, text }, to, output, { from: inputFormat, standalone: true }, editor.document.uri);
    const result = await service.run(req, { document: editor.document });
    if (result?.ok) void vscode.window.showInformationMessage(`Pandoc Forge: wrote ${path.basename(output)}`);
    else if (result && !result.cancelled) void vscode.window.showErrorMessage('Pandoc Forge: conversion failed (see Output).');
    return;
  }
  const req = await service.buildRequest({ file, text }, to, undefined, { from: inputFormat, standalone: false }, editor.document.uri);
  const result = await service.run(req, { document: editor.document });
  if (!result) return;
  if (!result.ok) {
    void vscode.window.showErrorMessage('Pandoc Forge: conversion failed (see Output).');
    return;
  }
  const doc = await vscode.workspace.openTextDocument({ content: result.output ?? '', language: languageFor(to) });
  await vscode.window.showTextDocument(doc, { viewColumn: vscode.ViewColumn.Beside, preview: true });
}

function languageFor(to: string): string {
  const base = to.split(/[+-]/)[0] ?? to;
  if (/^(gfm|markdown|commonmark)/.test(base)) return 'markdown';
  if (base.startsWith('html') || base === 'revealjs' || base === 'slidy' || base === 's5') return 'html';
  if (base === 'latex' || base === 'beamer' || base === 'context') return 'latex';
  if (base === 'rst') return 'restructuredtext';
  if (base === 'json' || base === 'ipynb' || base === 'csljson') return 'json';
  if (base === 'typst') return 'typst';
  if (base === 'org') return 'org';
  if (base === 'docbook' || base.startsWith('jats') || base === 'tei' || base === 'opml' || base === 'opendocument') return 'xml';
  return 'plaintext';
}
