import type { Diagnostic, Severity } from './types.js';

const BRACKET = /^\[(WARNING|INFO|ERROR)\]\s*(.*)$/;
const AT_LINE = /at (?:"([^"]+)" )?line (\d+) column (\d+)/;
const PARSEC = /^Error at "([^"]*)" \(line (\d+), column (\d+)\):?\s*(.*)$/;
const PAREN_LINE_COL = /\(line (\d+), column (\d+)\)/;
const LINE_COL_WORDS = /line (\d+),? column (\d+)/;
const FILTER_ERROR = /^Error running (?:filter|Lua filter) (.+?):?\s*$/;
const LUA_ERROR = /^Error running Lua:?\s*(.*)$/;
const PDF_ERROR = /^Error producing PDF\.?\s*(.*)$/;
const IO_ERROR = /^pandoc(?:\.exe)?: (.+?): (?:withBinaryFile|openBinaryFile|openFile|withFile|readFile): (.+)$/;
const PANDOC_PREFIX = /^pandoc(?:\.exe)?: (.+)$/;
const UNKNOWN_FORMAT = /^Unknown (input|output) format (.+)$/;
const CITEPROC = /^\[WARNING\] Citeproc: (.*)$/;

function isContinuation(line: string): boolean {
  return /^\s/.test(line) || line.startsWith('^') || /^(unexpected|expecting|Expected|Expecting|Got|Unable)/.test(line);
}

/**
 * Parse pandoc's stderr into structured diagnostics.
 *
 * Covers `[WARNING]`/`[INFO]` lines (with `at "file" line N column M` when present),
 * parsec errors (`Error at "source" (line 3, column 5):`), filter and Lua errors, PDF engine
 * failures, I/O errors (`pandoc: file: withBinaryFile: does not exist`) and unknown formats.
 * Anything unrecognised becomes one diagnostic whose severity follows the exit code.
 */
export function parsePandocStderr(stderr: string, exitCode: number | null = 0, fallbackFile?: string): Diagnostic[] {
  const out: Diagnostic[] = [];
  const lines = stderr.replace(/\r\n?/g, '\n').split('\n');
  const leftovers: string[] = [];
  let i = 0;
  const push = (d: Omit<Diagnostic, 'raw'> & { raw?: string }, rawLines: string[]): void => {
    out.push({ ...d, raw: d.raw ?? rawLines.join('\n') });
  };
  const collect = (): string[] => {
    const block: string[] = [];
    while (i < lines.length) {
      const next = lines[i] ?? '';
      if (next.trim() === '' || BRACKET.test(next) || PARSEC.test(next) || FILTER_ERROR.test(next) || PDF_ERROR.test(next)) break;
      if (!isContinuation(next) && block.length > 0 && !/^\S/.test(next)) break;
      block.push(next);
      i++;
    }
    return block;
  };

  while (i < lines.length) {
    const line = lines[i] ?? '';
    i++;
    if (line.trim() === '') continue;

    let m = CITEPROC.exec(line);
    if (m) {
      push({ severity: 'warning', message: `Citeproc: ${m[1] ?? ''}`.trim(), source: 'citeproc' }, [line]);
      continue;
    }
    m = BRACKET.exec(line);
    if (m) {
      const severity: Severity = m[1] === 'WARNING' ? 'warning' : m[1] === 'ERROR' ? 'error' : 'info';
      const message = (m[2] ?? '').trim();
      const loc = AT_LINE.exec(message);
      push(
        {
          severity,
          message,
          source: 'pandoc',
          file: loc?.[1] ?? (loc ? fallbackFile : undefined),
          line: loc ? Number(loc[2]) : undefined,
          column: loc ? Number(loc[3]) : undefined,
        },
        [line],
      );
      continue;
    }
    m = PARSEC.exec(line);
    if (m) {
      const rest = collect();
      const detail = [m[4] ?? '', ...rest].map((s) => s.trim()).filter(Boolean).join(' ');
      push(
        {
          severity: 'error',
          message: detail || 'Parse error',
          source: 'pandoc',
          file: m[1] && m[1] !== 'source' ? m[1] : fallbackFile,
          line: Number(m[2]),
          column: Number(m[3]),
        },
        [line, ...rest],
      );
      continue;
    }
    m = FILTER_ERROR.exec(line);
    if (m) {
      const rest = collect();
      const detail = rest.map((s) => s.trim()).filter(Boolean).join(' ');
      const lc = LINE_COL_WORDS.exec(detail) ?? PAREN_LINE_COL.exec(detail);
      push(
        {
          severity: 'error',
          message: `Filter ${m[1]} failed${detail ? `: ${detail}` : ''}`,
          source: 'filter',
          file: m[1],
          line: lc ? Number(lc[1]) : undefined,
          column: lc ? Number(lc[2]) : undefined,
        },
        [line, ...rest],
      );
      continue;
    }
    m = LUA_ERROR.exec(line);
    if (m) {
      const rest = collect();
      const detail = [m[1] ?? '', ...rest].map((s) => s.trim()).filter(Boolean).join(' ');
      push({ severity: 'error', message: `Lua error${detail ? `: ${detail}` : ''}`, source: 'filter' }, [line, ...rest]);
      continue;
    }
    m = PDF_ERROR.exec(line);
    if (m) {
      const rest: string[] = [];
      while (i < lines.length && (lines[i] ?? '').trim() !== '') rest.push(lines[i++] ?? '');
      const detail = [m[1] ?? '', ...rest].map((s) => s.trim()).filter(Boolean).join(' ');
      push({ severity: 'error', message: `PDF engine failed${detail ? `: ${detail}` : ''}`, source: 'pdf-engine' }, [line, ...rest]);
      continue;
    }
    m = IO_ERROR.exec(line);
    if (m) {
      push({ severity: 'error', message: `${m[1]}: ${m[2]}`, source: 'pandoc', file: m[1] }, [line]);
      continue;
    }
    m = UNKNOWN_FORMAT.exec(line);
    if (m) {
      push({ severity: 'error', message: line.trim(), source: 'pandoc' }, [line]);
      continue;
    }
    m = PANDOC_PREFIX.exec(line);
    if (m) {
      const rest = collect();
      const detail = [m[1] ?? '', ...rest].map((s) => s.trim()).filter(Boolean).join(' ');
      const lc = PAREN_LINE_COL.exec(detail) ?? LINE_COL_WORDS.exec(detail);
      push(
        {
          severity: 'error',
          message: detail,
          source: 'pandoc',
          line: lc ? Number(lc[1]) : undefined,
          column: lc ? Number(lc[2]) : undefined,
          file: lc ? fallbackFile : undefined,
        },
        [line, ...rest],
      );
      continue;
    }
    leftovers.push(line);
  }

  if (leftovers.length) {
    const text = leftovers.join('\n').trim();
    const lc = PAREN_LINE_COL.exec(text) ?? LINE_COL_WORDS.exec(text);
    const hasError = out.some((d) => d.severity === 'error');
    const severity: Severity = exitCode !== 0 && exitCode !== null && !hasError ? 'error' : exitCode === 0 ? 'info' : 'warning';
    out.push({
      severity,
      message: text,
      source: 'pandoc',
      raw: text,
      line: lc ? Number(lc[1]) : undefined,
      column: lc ? Number(lc[2]) : undefined,
      file: lc ? fallbackFile : undefined,
    });
  }
  if (exitCode !== 0 && exitCode !== null && !out.some((d) => d.severity === 'error')) {
    out.push({ severity: 'error', message: `pandoc exited with code ${exitCode}.`, source: 'pandoc', raw: '' });
  }
  return out;
}

export function formatDiagnostic(d: Diagnostic): string {
  const where = d.file ? `${d.file}${d.line ? `:${d.line}${d.column ? `:${d.column}` : ''}` : ''}: ` : d.line ? `line ${d.line}: ` : '';
  return `${where}${d.severity}: ${d.message}`;
}
