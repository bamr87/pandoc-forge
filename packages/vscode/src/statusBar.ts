import * as vscode from 'vscode';
import type { PandocService } from './pandocService.js';

/** `$(book) pandoc 3.14 · generic` — click to switch profile; warns when pandoc is missing or the workspace is untrusted. */
export function createStatusBar(service: PandocService): vscode.Disposable {
  const item = vscode.window.createStatusBarItem('pandocForge.status', vscode.StatusBarAlignment.Right, 90);
  item.name = 'Pandoc Forge';
  item.command = 'pandocForge.selectProfile';
  let version = 0;
  const refresh = async (): Promise<void> => {
    const my = ++version;
    const [loc, profile] = await Promise.all([service.locate(), service.activeProfile()]);
    if (my !== version) return;
    const profileName = profile?.name ?? 'no profile';
    const limited = service.trusted ? '' : ' (limited)';
    if (loc.found) {
      item.text = `$(book) pandoc ${loc.info.version} · ${profileName}${limited}`;
      item.tooltip = new vscode.MarkdownString(
        `**Pandoc Forge**\n\npandoc ${loc.info.version} at \`${loc.info.path}\`\n\nProfile: **${profileName}**${profile ? ` (\`${profile.path}\`)` : ''}\n\n${service.trusted ? 'Workspace trusted: filters and plugins may run.' : 'Untrusted workspace: limited mode, no filters or plugins.'}\n\nClick to select a profile.`,
      );
      item.backgroundColor = undefined;
    } else {
      item.text = `$(warning) pandoc missing`;
      item.tooltip = `${loc.reason}\n${loc.installHelp}`;
      item.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
      item.command = 'pandocForge.doctor';
    }
    item.show();
  };
  const sub = service.onDidChange(() => void refresh());
  void refresh();
  return vscode.Disposable.from(item, sub);
}
