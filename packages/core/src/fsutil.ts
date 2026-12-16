import type { Dirent } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import * as path from 'node:path';

export const DEFAULT_IGNORED_DIRS = new Set(['node_modules', '.git', 'dist', 'out', 'build', '_site', 'vendor', '.venv', 'venv', '__pycache__', '.cache', 'coverage', '.tox']);

export interface WalkOptions {
  /** Keep a file? Receives the absolute path. */
  match: (file: string) => boolean;
  maxDepth?: number;
  ignoreDirs?: Set<string>;
  /** Stop early when this many files were collected. */
  limit?: number;
}

/** Recursive directory walk with an ignore list and a depth cap. Never follows symlinked directories. */
export async function walkFiles(root: string, opts: WalkOptions): Promise<string[]> {
  const out: string[] = [];
  const ignore = opts.ignoreDirs ?? DEFAULT_IGNORED_DIRS;
  const maxDepth = opts.maxDepth ?? 8;
  const limit = opts.limit ?? 5000;
  const visit = async (dir: string, depth: number): Promise<void> => {
    if (out.length >= limit || depth > maxDepth) return;
    let entries: Dirent[];
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const e of entries) {
      if (out.length >= limit) return;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (!ignore.has(e.name) && !e.name.startsWith('.') ) await visit(full, depth + 1);
        else if (e.name === '.pandoc-forge') await visit(full, depth + 1);
      } else if (e.isFile() && opts.match(full)) {
        out.push(full);
      }
    }
  };
  await visit(root, 0);
  return out;
}

export async function isDirectory(p: string): Promise<boolean> {
  try {
    return (await stat(p)).isDirectory();
  } catch {
    return false;
  }
}

export async function isFile(p: string): Promise<boolean> {
  try {
    return (await stat(p)).isFile();
  } catch {
    return false;
  }
}

/**
 * Resolve `rel` inside `root` and refuse anything that escapes it (absolute paths, `..`).
 * Returns undefined when the path is not inside the root.
 */
export function resolveInside(root: string, rel: string): string | undefined {
  if (typeof rel !== 'string' || rel.length === 0 || rel.includes('\0')) return undefined;
  if (path.isAbsolute(rel) || /^[A-Za-z]:[\\/]/.test(rel)) return undefined;
  const resolvedRoot = path.resolve(root);
  const full = path.resolve(resolvedRoot, rel);
  const relative = path.relative(resolvedRoot, full);
  if (relative === '' || relative.startsWith('..') || path.isAbsolute(relative)) return undefined;
  return full;
}
