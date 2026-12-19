// Bundles the extension (ESM TypeScript sources + @pandoc-forge/core from source) into one CJS file
// and copies the repo's profiles/ and filters/ into bundled/ so the .vsix is self-contained.
import { cp, mkdir, rm } from 'node:fs/promises';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '..', '..');
const watch = process.argv.includes('--watch');

await rm(path.join(here, 'bundled'), { recursive: true, force: true });
await mkdir(path.join(here, 'bundled'), { recursive: true });
await cp(path.join(repo, 'profiles'), path.join(here, 'bundled', 'profiles'), { recursive: true, filter: (p) => !p.endsWith('README.md') });
await cp(path.join(repo, 'filters'), path.join(here, 'bundled', 'filters'), { recursive: true, filter: (p) => !p.endsWith('README.md') });
await cp(path.join(repo, 'LICENSE'), path.join(here, 'LICENSE'));

/** @type {esbuild.BuildOptions} */
const options = {
  entryPoints: [path.join(here, 'src', 'extension.ts')],
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  outfile: path.join(here, 'dist', 'extension.js'),
  external: ['vscode'],
  sourcemap: true,
  minify: false,
  logLevel: 'info',
  alias: {
    '@pandoc-forge/core': path.join(repo, 'packages', 'core', 'src', 'index.ts'),
  },
};

if (watch) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
} else {
  await esbuild.build(options);
}
