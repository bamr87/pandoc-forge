import { EXPORT_TARGETS } from '@pandoc-forge/core';
import type { ExportTarget } from '@pandoc-forge/core';
import * as vscode from 'vscode';
import type { PandocService } from '../pandocService.js';
import { convertDocument } from './convert.js';

export function exportTarget(id: string): ExportTarget | undefined {
  return EXPORT_TARGETS.find((t) => t.id === id);
}

/** `Pandoc Forge: Export to …` — a preset-format conversion of the active or clicked file. */
export async function exportTo(service: PandocService, targetId: string, uri?: vscode.Uri): Promise<void> {
  const target = exportTarget(targetId);
  if (!target) {
    void vscode.window.showErrorMessage(`Pandoc Forge: unknown export target ${targetId}`);
    return;
  }
  await convertDocument(service, uri, target.to);
}
