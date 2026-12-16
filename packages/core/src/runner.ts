import { execFile } from 'node:child_process';
import type { PandocRunner, RunOptions, RunResult } from './types.js';

const DEFAULT_TIMEOUT_MS = 120_000;
const DEFAULT_MAX_BUFFER = 64 * 1024 * 1024;

type ExecError = NodeJS.ErrnoException & { killed?: boolean; signal?: NodeJS.Signals | null; code?: number | string | null };

/**
 * The real runner: `execFile` with an argument vector, a timeout and an AbortSignal.
 * No shell is ever involved, so nothing in a path or an argument can be interpreted.
 */
export function createExecFileRunner(): PandocRunner {
  return {
    run(file: string, args: string[], options: RunOptions = {}): Promise<RunResult> {
      const started = Date.now();
      const command = [file, ...args];
      return new Promise<RunResult>((resolve) => {
        let cancelled = false;
        if (options.signal?.aborted) {
          resolve({ exitCode: null, stdout: '', stderr: '', timedOut: false, cancelled: true, durationMs: 0, command });
          return;
        }
        const child = execFile(
          file,
          args,
          {
            cwd: options.cwd,
            env: options.env ? { ...process.env, ...options.env } : process.env,
            timeout: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
            maxBuffer: options.maxBufferBytes ?? DEFAULT_MAX_BUFFER,
            windowsHide: true,
            encoding: 'utf8',
            killSignal: 'SIGTERM',
          },
          (error, stdout, stderr) => {
            const durationMs = Date.now() - started;
            let exitCode: number | null = 0;
            let timedOut = false;
            let spawnError: string | undefined;
            if (error) {
              const e = error as ExecError;
              if (e.killed || e.signal) {
                exitCode = null;
                if (!cancelled) timedOut = true;
              } else if (typeof e.code === 'number') {
                exitCode = e.code;
              } else if (typeof e.code === 'string') {
                exitCode = null;
                spawnError = `${e.code}: ${e.message}`;
              } else {
                exitCode = 1;
              }
            }
            resolve({
              exitCode,
              stdout: String(stdout ?? ''),
              stderr: String(stderr ?? ''),
              timedOut,
              cancelled,
              durationMs,
              command,
              spawnError,
            });
          },
        );
        const onAbort = (): void => {
          cancelled = true;
          child.kill('SIGTERM');
        };
        options.signal?.addEventListener('abort', onAbort, { once: true });
        child.on('close', () => options.signal?.removeEventListener('abort', onAbort));
        if (child.stdin) {
          // EPIPE happens when pandoc exits before reading stdin; the exit code reports the real error.
          child.stdin.on('error', () => undefined);
          if (options.stdin !== undefined) child.stdin.end(options.stdin);
          else child.stdin.end();
        }
      });
    },
  };
}

/** Quote a command for display only (the output channel, the CLI's verbose mode). Never executed. */
export function formatCommand(command: string[]): string {
  return command
    .map((part) => (/^[A-Za-z0-9_@%+=:,./-]+$/.test(part) ? part : `'${part.replace(/'/g, `'\\''`)}'`))
    .join(' ');
}
