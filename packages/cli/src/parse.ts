import { parseArgs } from 'node:util';

export type Command = 'convert' | 'batch' | 'profiles' | 'doctor';

export interface ParsedCli {
  command?: Command;
  positionals: string[];
  to?: string;
  from?: string;
  output?: string;
  outDir?: string;
  profile?: string;
  filters: string[];
  bibliography: string[];
  csl?: string;
  citeproc?: boolean;
  engine?: string;
  pandoc?: string;
  workspace?: string;
  ext: string[];
  standalone: boolean;
  trust: boolean;
  plugins: boolean;
  json: boolean;
  verbose: boolean;
  help: boolean;
  timeoutMs?: number;
  /** Everything after `--`, passed to pandoc verbatim. */
  extraArgs: string[];
}

export const USAGE = `pandoc-forge — universal document transformation on pandoc

Usage:
  pandoc-forge convert <input> (--to <format> | -o <file>) [options] [-- <pandoc args>]
  pandoc-forge batch <dir> --to <format> [--out-dir <dir>] [--ext md,rst] [options]
  pandoc-forge profiles [--json] [--workspace <dir>]
  pandoc-forge doctor [--json] [--workspace <dir>] [--trust]

Options:
  -t, --to <format>        pandoc writer, or pdf
  -f, --from <format>      pandoc reader (default: inferred from the extension)
  -o, --output <file>      output file (default: stdout)
  -p, --profile <name>     a bundled, workspace or plugin profile (defaults file) by name or path
  -F, --filter <path>      a Lua filter (bundled name, path); repeatable
      --bibliography <f>   bibliography file; repeatable (enables --citeproc)
      --csl <file>         CSL style
      --citeproc / --no-citeproc
      --engine <name>      PDF engine (default typst)
      --pandoc <path>      pandoc executable (default: PATH, then common locations)
      --workspace <dir>    where to look for .pandoc-forge/ (default: cwd)
      --trust              allow non-Lua plugin filters (you trust this workspace)
      --no-plugins         do not read .pandoc-forge/plugins or _extensions
  -s, --standalone
      --timeout <ms>
      --json               machine-readable output (profiles, doctor)
  -v, --verbose            print the exact pandoc command
  -h, --help

Exit codes: 0 ok · 1 conversion failed · 2 usage · 3 pandoc not found`;

export function parseCli(argv: string[]): ParsedCli {
  const dd = argv.indexOf('--');
  const own = dd >= 0 ? argv.slice(0, dd) : argv;
  const extraArgs = dd >= 0 ? argv.slice(dd + 1) : [];
  const { values, positionals } = parseArgs({
    args: own,
    allowPositionals: true,
    strict: true,
    options: {
      to: { type: 'string', short: 't' },
      from: { type: 'string', short: 'f' },
      output: { type: 'string', short: 'o' },
      'out-dir': { type: 'string' },
      profile: { type: 'string', short: 'p' },
      filter: { type: 'string', short: 'F', multiple: true },
      bibliography: { type: 'string', multiple: true },
      csl: { type: 'string' },
      citeproc: { type: 'boolean' },
      'no-citeproc': { type: 'boolean' },
      engine: { type: 'string' },
      pandoc: { type: 'string' },
      workspace: { type: 'string' },
      ext: { type: 'string' },
      standalone: { type: 'boolean', short: 's' },
      trust: { type: 'boolean' },
      'no-plugins': { type: 'boolean' },
      json: { type: 'boolean' },
      verbose: { type: 'boolean', short: 'v' },
      help: { type: 'boolean', short: 'h' },
      timeout: { type: 'string' },
    },
  });
  const [cmd, ...rest] = positionals;
  const commands: Command[] = ['convert', 'batch', 'profiles', 'doctor'];
  if (cmd && !commands.includes(cmd as Command)) throw new Error(`unknown command "${cmd}"`);
  const timeoutMs = values.timeout ? Number.parseInt(values.timeout, 10) : undefined;
  if (values.timeout && !Number.isFinite(timeoutMs)) throw new Error('--timeout must be a number of milliseconds');
  return {
    command: cmd as Command | undefined,
    positionals: rest,
    to: values.to,
    from: values.from,
    output: values.output,
    outDir: values['out-dir'],
    profile: values.profile,
    filters: values.filter ?? [],
    bibliography: values.bibliography ?? [],
    csl: values.csl,
    citeproc: values['no-citeproc'] ? false : values.citeproc ? true : undefined,
    engine: values.engine,
    pandoc: values.pandoc,
    workspace: values.workspace,
    ext: values.ext ? values.ext.split(',').map((s) => s.trim()).filter(Boolean) : [],
    standalone: values.standalone ?? false,
    trust: values.trust ?? false,
    plugins: !values['no-plugins'],
    json: values.json ?? false,
    verbose: values.verbose ?? false,
    help: values.help ?? false,
    timeoutMs,
    extraArgs,
  };
}
