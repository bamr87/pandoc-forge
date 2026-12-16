import * as path from 'node:path';
import { randomBytes } from 'node:crypto';

/**
 * Where an export goes. `outputDirectory` empty → beside the source. Supports `${workspaceFolder}`,
 * `${fileDirname}` and `${fileBasenameNoExtension}`; a relative directory resolves against the
 * workspace folder (or the file's directory when there is none).
 */
export function outputPathFor(inputPath: string, ext: string, outputDirectory: string, workspaceFolder?: string): string {
  const dir = path.dirname(inputPath);
  const base = path.basename(inputPath, path.extname(inputPath));
  const fileName = `${base}${ext}`;
  if (!outputDirectory) return path.join(dir, fileName);
  const substituted = outputDirectory
    .replace(/\$\{workspaceFolder\}/g, workspaceFolder ?? dir)
    .replace(/\$\{fileDirname\}/g, dir)
    .replace(/\$\{fileBasenameNoExtension\}/g, base);
  const resolvedDir = path.isAbsolute(substituted) ? substituted : path.resolve(workspaceFolder ?? dir, substituted);
  return path.join(resolvedDir, fileName);
}

/** A sibling path that does not collide: `name.docx` → `name (2).docx`. Pure; the caller checks existence. */
export function numberedSibling(p: string, n: number): string {
  const ext = path.extname(p);
  return path.join(path.dirname(p), `${path.basename(p, ext)} (${n})${ext}`);
}

export function debounce<T extends unknown[]>(fn: (...args: T) => void, ms: number): ((...args: T) => void) & { cancel(): void } {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const wrapped = (...args: T): void => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      fn(...args);
    }, ms);
  };
  wrapped.cancel = (): void => {
    if (timer) clearTimeout(timer);
    timer = undefined;
  };
  return wrapped;
}

export function nonce(): string {
  return randomBytes(16).toString('base64');
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
