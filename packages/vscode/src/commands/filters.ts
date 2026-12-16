import * as vscode from 'vscode';
import type { PandocService } from '../pandocService.js';
import { LIMITED_MODE_MESSAGE } from '../trust.js';

/** Multi-select QuickPick of bundled, workspace and plugin Lua filters; remembered per workspace. */
export async function selectFilters(service: PandocService): Promise<void> {
  if (!service.trusted) {
    const choice = await vscode.window.showWarningMessage(LIMITED_MODE_MESSAGE, 'Manage Workspace Trust');
    if (choice) void vscode.commands.executeCommand('workbench.trust.manage');
    return;
  }
  const available = await service.availableFilters();
  const active = new Set(service.activeFilterNames());
  const items: Array<vscode.QuickPickItem & { value: string }> = available.map((f) => ({
    label: f.name ?? f.path,
    description: `${f.source}${f.kind !== 'lua' ? ` · ${f.kind}${f.trusted ? '' : ' (refused until trusted)'}` : ''}`,
    detail: f.path,
    picked: active.has(f.name ?? f.path),
    value: f.name ?? f.path,
  }));
  if (!items.length) {
    void vscode.window.showInformationMessage('Pandoc Forge: no filters found (bundled filters ship with the extension; workspace filters live in .pandoc-forge/filters/).');
    return;
  }
  const picked = await vscode.window.showQuickPick(items, { canPickMany: true, placeHolder: 'Lua filters to apply to conversions and the preview', matchOnDescription: true, matchOnDetail: true });
  if (!picked) return;
  await service.setActiveFilters(picked.map((p) => p.value));
  void vscode.window.setStatusBarMessage(`Pandoc Forge: ${picked.length} filter${picked.length === 1 ? '' : 's'} selected`, 3000);
}
