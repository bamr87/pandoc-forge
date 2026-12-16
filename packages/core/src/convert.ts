import * as path from 'node:path';
import { buildArgs } from './args.js';
import type { BuildArgsOptions } from './args.js';
import { parsePandocStderr } from './diagnostics.js';
import { createExecFileRunner } from './runner.js';
import type { ConversionRequest, ConversionResult, Diagnostic, PandocInfo, PandocRunner } from './types.js';

export interface ConvertContext extends BuildArgsOptions {
  /** The located pandoc (or just its path). */
  pandoc: PandocInfo | string;
  runner?: PandocRunner;
  timeoutMs?: number;
  signal?: AbortSignal;
  env?: Record<string, string | undefined>;
}

/**
 * Run one conversion: build the argument vector, execute pandoc, parse stderr.
 * Never throws for pandoc failures; those come back as diagnostics.
 */
export async function convert(req: ConversionRequest, ctx: ConvertContext): Promise<ConversionResult> {
  const pandocPath = typeof ctx.pandoc === 'string' ? ctx.pandoc : ctx.pandoc.path;
  const runner = ctx.runner ?? createExecFileRunner();
  const built = buildArgs(req, { allowExternalFilters: ctx.allowExternalFilters });
  const diagnostics: Diagnostic[] = [...built.diagnostics];
  const command = [pandocPath, ...built.args];
  if (diagnostics.some((d) => d.severity === 'error')) {
    return { ok: false, diagnostics, command, durationMs: 0, cancelled: false, timedOut: false, exitCode: null };
  }
  const cwd = req.cwd ?? (req.input ? path.dirname(path.resolve(req.input)) : undefined);
  const result = await runner.run(pandocPath, built.args, {
    cwd,
    timeoutMs: ctx.timeoutMs,
    signal: ctx.signal,
    stdin: req.inputText,
    env: ctx.env,
  });
  const fallbackFile = req.input ? path.basename(req.input) : undefined;
  if (result.spawnError) {
    diagnostics.push({
      severity: 'error',
      message: `Could not start pandoc at ${pandocPath}: ${result.spawnError}`,
      source: 'pandoc-forge',
      raw: result.spawnError,
    });
  }
  if (result.timedOut) {
    diagnostics.push({ severity: 'error', message: `pandoc timed out after ${ctx.timeoutMs ?? 120000} ms.`, source: 'pandoc-forge', raw: '' });
  }
  if (result.cancelled) {
    diagnostics.push({ severity: 'info', message: 'Conversion cancelled.', source: 'pandoc-forge', raw: '' });
  }
  if (!result.cancelled) diagnostics.push(...parsePandocStderr(result.stderr, result.exitCode, fallbackFile));
  const ok = result.exitCode === 0 && !result.timedOut && !result.cancelled && !result.spawnError;
  return {
    ok,
    diagnostics,
    output: req.output ? undefined : result.stdout,
    outputPath: ok && req.output ? path.resolve(cwd ?? process.cwd(), req.output) : undefined,
    command: result.command,
    durationMs: result.durationMs,
    cancelled: result.cancelled,
    timedOut: result.timedOut,
    exitCode: result.exitCode,
  };
}
