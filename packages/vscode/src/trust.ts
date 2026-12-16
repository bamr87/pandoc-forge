import * as vscode from 'vscode';

/** Workspace trust gate. In an untrusted workspace nothing but pandoc itself runs: no filters, no plugins. */
export function isWorkspaceTrusted(): boolean {
  return vscode.workspace.isTrusted;
}

export const LIMITED_MODE_MESSAGE =
  'Pandoc Forge is in limited mode because this workspace is not trusted: documents convert, but no Lua filters or plugins run and workspace-level executable settings are ignored. Trust the workspace to enable them.';
