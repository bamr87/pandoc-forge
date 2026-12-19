import * as vscode from 'vscode';
import type { PandocService } from '../pandocService.js';

/** `Pandoc Forge: Doctor` — pandoc, engines, crossref, profiles, plugins, trust; printed to the output channel. */
export async function runDoctor(service: PandocService): Promise<void> {
  await vscode.window.withProgress({ location: vscode.ProgressLocation.Window, title: 'Pandoc Forge: doctor…' }, async () => {
    const { report, text } = await service.doctorReport();
    service.output.appendLine('');
    service.output.appendLine(text);
    service.output.show(true);
    if (!report.pandoc.found) {
      const choice = await vscode.window.showWarningMessage(`Pandoc Forge: ${report.pandoc.reason}`, 'Install help', 'Set pandoc path');
      if (choice === 'Install help') void vscode.env.openExternal(vscode.Uri.parse('https://pandoc.org/installing.html'));
      else if (choice === 'Set pandoc path') void vscode.commands.executeCommand('workbench.action.openSettings', 'pandocForge.pandocPath');
    } else {
      const problems = report.plugins.flatMap((p) => p.errors).length + report.profileErrors.length;
      void vscode.window.showInformationMessage(`Pandoc Forge: pandoc ${report.pandoc.info.version} ok${problems ? `, ${problems} problem${problems > 1 ? 's' : ''} in profiles/plugins (see Output)` : ''}.`);
    }
  });
}
