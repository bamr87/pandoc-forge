import { describe, expect, it } from 'vitest';
import { createExecFileRunner, formatCommand } from './runner.js';

describe('execFile runner', () => {
  it('runs a real process with an argument vector and captures output', async () => {
    const r = await createExecFileRunner().run(process.execPath, ['-e', 'process.stdout.write("out"); process.stderr.write("err"); process.exit(3)']);
    expect(r.exitCode).toBe(3);
    expect(r.stdout).toBe('out');
    expect(r.stderr).toBe('err');
    expect(r.command[0]).toBe(process.execPath);
  });
  it('feeds stdin and reports a spawn failure without throwing', async () => {
    const r = await createExecFileRunner().run(process.execPath, ['-e', 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>process.stdout.write(d.toUpperCase()))'], { stdin: 'abc' });
    expect(r.stdout).toBe('ABC');
    const missing = await createExecFileRunner().run('/definitely/not/here/pandoc', ['--version']);
    expect(missing.exitCode).toBeNull();
    expect(missing.spawnError).toMatch(/ENOENT/);
  });
  it('times out and cancels', async () => {
    const t = await createExecFileRunner().run(process.execPath, ['-e', 'setTimeout(()=>{}, 10000)'], { timeoutMs: 100 });
    expect(t.timedOut).toBe(true);
    const ac = new AbortController();
    const p = createExecFileRunner().run(process.execPath, ['-e', 'setTimeout(()=>{}, 10000)'], { signal: ac.signal });
    setTimeout(() => ac.abort(), 50);
    const c = await p;
    expect(c.cancelled).toBe(true);
    expect(c.timedOut).toBe(false);
  });
  it('formats commands for display with quoting', () => {
    expect(formatCommand(['pandoc', '--to=html', 'my file.md', "it's"])).toBe(`pandoc --to=html 'my file.md' 'it'\\''s'`);
  });
});
