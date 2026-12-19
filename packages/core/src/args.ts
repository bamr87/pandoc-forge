import * as path from 'node:path';
import { PDF_ENGINES } from './detect.js';
import type { ConversionRequest, Diagnostic, FilterRef } from './types.js';

export interface BuildArgsOptions {
  /** Allow non-Lua filters (the workspace is trusted and the plugin is trusted). Default false. */
  allowExternalFilters?: boolean;
}

export interface BuiltArgs {
  args: string[];
  /** Problems found while building (refused filters, a PDF request without a .pdf output, …). */
  diagnostics: Diagnostic[];
  /** Filters that were dropped and why. */
  refusedFilters: Array<{ filter: FilterRef; reason: string }>;
}

const forge = (message: string, severity: Diagnostic['severity'] = 'error'): Diagnostic => ({
  severity,
  message,
  source: 'pandoc-forge',
  raw: message,
});

function sortedEntries(record: Record<string, string> | undefined): Array<[string, string]> {
  return Object.entries(record ?? {}).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
}

/**
 * Turn a request into pandoc's argument vector. Deterministic: the same request always yields
 * the same array, in this order: defaults, from, to, standalone, pdf-engine, filters, citeproc,
 * bibliography, csl, extract-media, resource-path, metadata, variables, extraArgs, output, input.
 */
export function buildArgs(req: ConversionRequest, opts: BuildArgsOptions = {}): BuiltArgs {
  const args: string[] = [];
  const diagnostics: Diagnostic[] = [];
  const refusedFilters: BuiltArgs['refusedFilters'] = [];

  if (!req.to) diagnostics.push(forge('No output format (`to`) was given.'));
  if (req.input === undefined && req.inputText === undefined) diagnostics.push(forge('No input: give a file path or text.'));
  if (req.input !== undefined && req.inputText !== undefined) diagnostics.push(forge('Give either an input file or input text, not both.'));

  if (req.profile) args.push(`--defaults=${req.profile}`);
  if (req.from) args.push(`--from=${req.from}`);

  const isPdf = req.to === 'pdf';
  if (isPdf) {
    if (!req.output) diagnostics.push(forge('PDF output needs an output file ending in .pdf.'));
    else if (path.extname(req.output).toLowerCase() !== '.pdf') diagnostics.push(forge(`PDF output must end in .pdf, got "${path.basename(req.output)}".`));
    const engine = req.engine ?? 'typst';
    const intermediate = PDF_ENGINES[engine];
    if (!intermediate) diagnostics.push(forge(`Unknown PDF engine "${engine}". Known: ${Object.keys(PDF_ENGINES).join(', ')}.`));
    else args.push(`--to=${intermediate}`);
    args.push(`--pdf-engine=${engine}`);
  } else if (req.to) {
    args.push(`--to=${req.to}`);
  }

  if (req.standalone || isPdf) args.push('--standalone');

  for (const f of req.filters ?? []) {
    if (f.kind === 'lua') {
      args.push(`--lua-filter=${f.path}`);
      continue;
    }
    if (!opts.allowExternalFilters || !f.trusted) {
      const reason = `${f.kind} filter "${f.name ?? path.basename(f.path)}" refused: only Lua filters run unless the workspace trusts the plugin that provides it.`;
      refusedFilters.push({ filter: f, reason });
      diagnostics.push(forge(reason, 'warning'));
      continue;
    }
    args.push(`--filter=${f.path}`);
  }

  if (req.citeproc) args.push('--citeproc');
  for (const b of req.bibliography ?? []) args.push(`--bibliography=${b}`);
  if (req.csl) args.push(`--csl=${req.csl}`);
  if (req.extractMedia) args.push(`--extract-media=${req.extractMedia}`);
  if (req.resourcePath?.length) args.push(`--resource-path=${req.resourcePath.join(path.delimiter)}`);
  for (const [k, v] of sortedEntries(req.metadata)) args.push(`--metadata=${k}:${v}`);
  for (const [k, v] of sortedEntries(req.variables)) args.push(`--variable=${k}:${v}`);

  for (const extra of req.extraArgs ?? []) {
    if (typeof extra !== 'string' || extra.length === 0) continue;
    if (/[\r\n]/.test(extra)) {
      diagnostics.push(forge(`Ignored an extra argument containing a line break: ${JSON.stringify(extra)}.`, 'warning'));
      continue;
    }
    args.push(extra);
  }

  if (req.output) args.push(`--output=${req.output}`);
  if (req.input !== undefined) args.push(req.input);

  return { args, diagnostics, refusedFilters };
}
