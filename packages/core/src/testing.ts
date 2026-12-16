/**
 * Test doubles for @pandoc-forge/core consumers. No pandoc is needed anywhere in the unit tests.
 */
import type { PandocRunner, RunOptions, RunResult } from './types.js';

export interface MockCall {
  file: string;
  args: string[];
  options: RunOptions;
}

export interface MockRule {
  /** Matches on the executable and arguments; the first matching rule wins. */
  when: (file: string, args: string[], options: RunOptions) => boolean;
  result: Partial<RunResult> | ((file: string, args: string[], options: RunOptions) => Partial<RunResult>);
}

export interface MockRunner extends PandocRunner {
  calls: MockCall[];
  rules: MockRule[];
  /** Add a rule; returns the runner for chaining. */
  on(when: MockRule['when'], result: MockRule['result']): MockRunner;
  reset(): void;
}

/** Realistic `pandoc --version` output for a given version. */
export function pandocVersionOutput(version = '3.14', dataDir = '/home/user/.local/share/pandoc'): string {
  return [
    `pandoc ${version}`,
    'Features: +server +lua',
    'Scripting engine: Lua 5.4',
    `User data directory: ${dataDir}`,
    'Copyright (C) 2006-2026 John MacFarlane. Web: https://pandoc.org',
    'This is free software; see the source for copying conditions. There is no',
    'warranty, not even for merchantability or fitness for a particular purpose.',
    '',
  ].join('\n');
}

/**
 * A scripted runner. With no rules it behaves like a pandoc that exits 0 and echoes nothing;
 * `pandocVersion` answers `--version` for the given version (or reports ENOENT when `undefined`).
 */
export function createMockRunner(opts: { pandocVersion?: string | null; defaultResult?: Partial<RunResult> } = {}): MockRunner {
  const calls: MockCall[] = [];
  const rules: MockRule[] = [];
  const base = (file: string, args: string[]): RunResult => ({
    exitCode: 0,
    stdout: '',
    stderr: '',
    timedOut: false,
    cancelled: false,
    durationMs: 1,
    command: [file, ...args],
  });
  const runner: MockRunner = {
    calls,
    rules,
    on(when, result) {
      rules.push({ when, result });
      return runner;
    },
    reset() {
      calls.length = 0;
      rules.length = 0;
    },
    async run(file, args, options = {}) {
      calls.push({ file, args: [...args], options });
      if (options.signal?.aborted) return { ...base(file, args), exitCode: null, cancelled: true };
      for (const rule of rules) {
        if (rule.when(file, args, options)) {
          const r = typeof rule.result === 'function' ? rule.result(file, args, options) : rule.result;
          return { ...base(file, args), ...r };
        }
      }
      if (args.length === 1 && args[0] === '--version') {
        if (opts.pandocVersion === null) {
          return { ...base(file, args), exitCode: null, spawnError: 'ENOENT: spawn pandoc ENOENT' };
        }
        return { ...base(file, args), stdout: pandocVersionOutput(opts.pandocVersion ?? '3.14') };
      }
      return { ...base(file, args), ...(opts.defaultResult ?? {}) };
    },
  };
  return runner;
}
