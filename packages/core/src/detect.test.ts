import { describe, expect, it } from 'vitest';
import { commonPandocPaths, findPandoc, parsePandocVersion, which } from './detect.js';
import { createMockRunner, pandocVersionOutput } from './testing.js';
import { compareVersions, isSupportedVersion } from './version.js';

const existsIn = (paths: string[]) => async (p: string): Promise<boolean> => paths.includes(p);

describe('version helpers', () => {
  it('compares dotted versions numerically', () => {
    expect(compareVersions('3.14', '3.1')).toBe(1);
    expect(compareVersions('3.1', '3.1.0')).toBe(0);
    expect(compareVersions('2.19.2', '3.1')).toBe(-1);
    expect(isSupportedVersion('3.1')).toBe(true);
    expect(isSupportedVersion('3.0.1')).toBe(false);
    expect(isSupportedVersion('3.14')).toBe(true);
  });

  it('parses pandoc --version output', () => {
    const v = parsePandocVersion(pandocVersionOutput('3.14', '/Users/x/.local/share/pandoc'));
    expect(v?.version).toBe('3.14');
    expect(v?.parts).toEqual([3, 14]);
    expect(v?.dataDir).toBe('/Users/x/.local/share/pandoc');
    expect(v?.scriptingEngine).toBe('Lua 5.4');
    expect(parsePandocVersion('pandoc.exe 3.1.12.1\n')?.version).toBe('3.1.12.1');
    expect(parsePandocVersion('nothing')).toBeUndefined();
  });
});

describe('which', () => {
  it('resolves names against PATH', async () => {
    const exists = existsIn(['/usr/local/bin/pandoc']);
    expect(await which('pandoc', { env: { PATH: '/usr/bin:/usr/local/bin' }, platform: 'linux', exists })).toBe('/usr/local/bin/pandoc');
    expect(await which('typst', { env: { PATH: '/usr/bin' }, platform: 'linux', exists })).toBeUndefined();
  });
  it('uses PATHEXT on Windows', async () => {
    const exists = existsIn(['C:\\tools\\pandoc.exe']);
    const found = await which('pandoc', { env: { Path: 'C:\\tools', PATHEXT: '.COM;.EXE' }, platform: 'win32', exists });
    expect(found?.toLowerCase().endsWith('pandoc.exe')).toBe(true);
  });
});

describe('findPandoc', () => {
  it('prefers the configured path, then PATH, then common locations', async () => {
    const runner = createMockRunner({ pandocVersion: '3.14' });
    const exists = existsIn(['/custom/pandoc', '/usr/bin/pandoc', '/opt/homebrew/bin/pandoc']);
    const a = await findPandoc({ configuredPath: '/custom/pandoc', env: { PATH: '/usr/bin' }, platform: 'darwin', homedir: '/Users/x', exists, runner });
    expect(a.found && a.info.path).toBe('/custom/pandoc');
    expect(a.found && a.info.source).toBe('setting');
    const b = await findPandoc({ env: { PATH: '/usr/bin' }, platform: 'darwin', homedir: '/Users/x', exists, runner });
    expect(b.found && b.info.path).toBe('/usr/bin/pandoc');
    const c = await findPandoc({ env: { PATH: '/nowhere' }, platform: 'darwin', homedir: '/Users/x', exists, runner });
    expect(c.found && c.info.path).toBe('/opt/homebrew/bin/pandoc');
    expect(c.found && c.info.source).toBe('common');
  });

  it('reports a missing pandoc with install help instead of throwing', async () => {
    const runner = createMockRunner({ pandocVersion: null });
    const r = await findPandoc({ env: { PATH: '/nowhere' }, platform: 'linux', homedir: '/home/x', exists: existsIn([]), runner });
    expect(r.found).toBe(false);
    if (!r.found) {
      expect(r.installHelp).toMatch(/pandoc.org\/installing/);
      expect(r.reason).toMatch(/No working pandoc/);
    }
  });

  it('rejects a pandoc older than the minimum', async () => {
    const runner = createMockRunner({ pandocVersion: '2.19.2' });
    const r = await findPandoc({ env: { PATH: '/usr/bin' }, platform: 'linux', homedir: '/home/x', exists: existsIn(['/usr/bin/pandoc']), runner });
    expect(r.found).toBe(false);
    if (!r.found) expect(r.reason).toMatch(/older than the minimum supported 3\.1/);
  });

  it('skips a configured path that does not run and falls through to PATH', async () => {
    const runner = createMockRunner({ pandocVersion: '3.14' }).on(
      (file, args) => file === '/broken/pandoc' && args[0] === '--version',
      { exitCode: null, spawnError: 'EACCES: permission denied' },
    );
    const r = await findPandoc({ configuredPath: '/broken/pandoc', env: { PATH: '/usr/bin' }, platform: 'linux', homedir: '/h', exists: existsIn(['/broken/pandoc', '/usr/bin/pandoc']), runner });
    expect(r.found && r.info.path).toBe('/usr/bin/pandoc');
  });

  it('lists platform-specific common paths', () => {
    expect(commonPandocPaths('win32', 'C:\\Users\\x', { ProgramFiles: 'C:\\PF' })[0]).toBe('C:\\PF\\Pandoc\\pandoc.exe');
    expect(commonPandocPaths('linux', '/home/x')).toContain('/usr/bin/pandoc');
    expect(commonPandocPaths('darwin', '/Users/x')[0]).toBe('/opt/homebrew/bin/pandoc');
  });
});
