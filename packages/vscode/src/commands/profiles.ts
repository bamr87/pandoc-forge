import * as vscode from 'vscode';
import type { PandocService } from '../pandocService.js';

/** QuickPick of workspace, plugin and bundled profiles; remembered per workspace. */
export async function selectProfile(service: PandocService): Promise<void> {
  const { profiles, errors } = await service.profiles();
  const active = await service.activeProfile();
  const items: Array<vscode.QuickPickItem & { value?: string }> = [
    { label: '$(circle-slash) No profile', description: 'pandoc defaults only', value: '' },
  ];
  for (const source of ['workspace', 'plugin', 'bundled'] as const) {
    const group = profiles.filter((p) => p.source === source);
    if (!group.length) continue;
    items.push({ label: source, kind: vscode.QuickPickItemKind.Separator });
    for (const p of group) {
      items.push({
        label: `${p.path === active?.path ? '$(check) ' : ''}${p.name}`,
        description: p.to ? `→ ${p.to}` : undefined,
        detail: p.description ?? p.path,
        value: p.path,
      });
    }
  }
  for (const e of errors) items.push({ label: `$(warning) ${e.file}`, detail: e.error });
  const picked = await vscode.window.showQuickPick(items, { placeHolder: `Profile (active: ${active?.name ?? 'none'})`, matchOnDescription: true, matchOnDetail: true });
  if (!picked || picked.value === undefined) return;
  await service.setActiveProfile(picked.value || undefined);
  void vscode.window.setStatusBarMessage(`Pandoc Forge: profile ${picked.value ? picked.label.replace('$(check) ', '') : 'cleared'}`, 3000);
}
