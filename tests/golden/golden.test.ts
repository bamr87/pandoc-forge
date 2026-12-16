/**
 * Golden tests: run the real pandoc over tests/golden/<case>/ and compare with expected output.
 * Skipped when pandoc is absent (every fleet developer machine) unless PANDOC_REQUIRED=1 (CI).
 * GOLDEN_UPDATE=1 rewrites the expected files from the actual output; review the diff.
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';
import { describe, expect, it } from 'vitest';
import { createExecFileRunner, findPandoc } from '@pandoc-forge/core';

const here = path.dirname(fileURLToPath(import.meta.url));

interface Variant {
  args: string[];
  expected?: string;
}
interface Case extends Variant {
  description: string;
  input: string;
  also?: Variant[];
}

const normalize = (s: string): string =>
  s
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.replace(/\s+$/, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const pandoc = await findPandoc();
const required = process.env['PANDOC_REQUIRED'] === '1';
const update = process.env['GOLDEN_UPDATE'] === '1';

if (!pandoc.found && required) {
  throw new Error(`PANDOC_REQUIRED=1 but ${pandoc.reason}`);
}

const caseDirs = (await readdir(here, { withFileTypes: true }))
  .filter((d) => d.isDirectory() && !d.name.startsWith('_'))
  .map((d) => d.name)
  .sort();

describe.skipIf(!pandoc.found)('golden (real pandoc)', () => {
  it('found a supported pandoc', () => {
    expect(pandoc.found).toBe(true);
  });

  for (const name of caseDirs) {
    const dir = path.join(here, name);
    it(name, async () => {
      if (!pandoc.found) return;
      const c = parseYaml(await readFile(path.join(dir, 'case.yml'), 'utf8')) as Case;
      const variants: Variant[] = [{ args: c.args, expected: c.expected }, ...(c.also ?? [])];
      for (const v of variants) {
        const args = [...v.args, c.input];
        const r = await createExecFileRunner().run(pandoc.info.path, args, { cwd: dir, timeoutMs: 60_000 });
        const command = `pandoc ${args.join(' ')}`;
        expect(r.spawnError, command).toBeUndefined();
        expect(r.exitCode, `${command}\n${r.stderr}`).toBe(0);
        if (!v.expected) continue;
        const expectedPath = path.join(dir, v.expected);
        const actual = normalize(r.stdout);
        if (update) {
          await writeFile(expectedPath, `${actual}\n`);
          continue;
        }
        const expected = normalize(await readFile(expectedPath, 'utf8'));
        expect(actual, `${command}\n--- stderr ---\n${r.stderr}\n--- actual ---\n${actual}`).toBe(expected);
      }
    });
  }
});
