import type { PandocRunner } from './types.js';

/** Static fallback when `pandoc --list-output-formats` is unavailable (pandoc 3.x list). */
export const FALLBACK_OUTPUT_FORMATS: string[] = [
  'ansi', 'asciidoc', 'asciidoc_legacy', 'asciidoctor', 'beamer', 'biblatex', 'bibtex', 'chunkedhtml', 'commonmark',
  'commonmark_x', 'context', 'csljson', 'djot', 'docbook', 'docbook4', 'docbook5', 'docx', 'dokuwiki', 'dzslides', 'epub',
  'epub2', 'epub3', 'fb2', 'gfm', 'haddock', 'html', 'html4', 'html5', 'icml', 'ipynb', 'jats', 'jats_archiving',
  'jats_articleauthoring', 'jats_publishing', 'jira', 'json', 'latex', 'man', 'markdown', 'markdown_github',
  'markdown_mmd', 'markdown_phpextra', 'markdown_strict', 'markua', 'mediawiki', 'ms', 'muse', 'native', 'odt',
  'opendocument', 'opml', 'org', 'pdf', 'plain', 'pptx', 'revealjs', 'rst', 's5', 'slideous', 'slidy', 'tei', 'texinfo',
  'textile', 'typst', 'xwiki', 'zimwiki',
];

export const FALLBACK_INPUT_FORMATS: string[] = [
  'biblatex', 'bibtex', 'bits', 'commonmark', 'commonmark_x', 'creole', 'csljson', 'csv', 'djot', 'docbook', 'docx',
  'dokuwiki', 'endnotexml', 'epub', 'fb2', 'gfm', 'haddock', 'html', 'ipynb', 'jats', 'jira', 'json', 'latex', 'man',
  'markdown', 'markdown_github', 'markdown_mmd', 'markdown_phpextra', 'markdown_strict', 'mdoc', 'mediawiki', 'muse',
  'native', 'odt', 'opml', 'org', 'pod', 'ris', 'rst', 'rtf', 't2t', 'textile', 'tikiwiki', 'tsv', 'twiki', 'typst',
  'vimwiki',
];

/** `pandoc --list-output-formats`, falling back to the static list; `pdf` is always offered. */
export async function listOutputFormats(runner: PandocRunner, pandocPath: string): Promise<string[]> {
  const r = await runner.run(pandocPath, ['--list-output-formats'], { timeoutMs: 15_000 });
  const parsed = r.exitCode === 0 ? r.stdout.split(/\r?\n/).map((s) => s.trim()).filter(Boolean) : [];
  const list = parsed.length ? parsed : [...FALLBACK_OUTPUT_FORMATS];
  if (!list.includes('pdf')) list.push('pdf');
  return list.sort();
}

export async function listInputFormats(runner: PandocRunner, pandocPath: string): Promise<string[]> {
  const r = await runner.run(pandocPath, ['--list-input-formats'], { timeoutMs: 15_000 });
  const parsed = r.exitCode === 0 ? r.stdout.split(/\r?\n/).map((s) => s.trim()).filter(Boolean) : [];
  return (parsed.length ? parsed : [...FALLBACK_INPUT_FORMATS]).sort();
}

/** The export targets every surface offers, with the file extension each one writes. */
export interface ExportTarget {
  id: string;
  label: string;
  to: string;
  ext: string;
  /** Default standalone? (documents yes; fragments no) */
  standalone: boolean;
}

export const EXPORT_TARGETS: ExportTarget[] = [
  { id: 'docx', label: 'Word (docx)', to: 'docx', ext: '.docx', standalone: true },
  { id: 'pdf', label: 'PDF (configured engine)', to: 'pdf', ext: '.pdf', standalone: true },
  { id: 'epub', label: 'EPUB', to: 'epub', ext: '.epub', standalone: true },
  { id: 'html', label: 'HTML', to: 'html', ext: '.html', standalone: true },
  { id: 'typst', label: 'Typst', to: 'typst', ext: '.typ', standalone: true },
  { id: 'latex', label: 'LaTeX', to: 'latex', ext: '.tex', standalone: true },
  { id: 'revealjs', label: 'reveal.js slides', to: 'revealjs', ext: '.html', standalone: true },
];

const EXTENSIONS: Record<string, string> = {
  asciidoc: '.adoc', asciidoctor: '.adoc', beamer: '.tex', commonmark: '.md', commonmark_x: '.md', context: '.tex',
  djot: '.dj', docbook: '.xml', docbook4: '.xml', docbook5: '.xml', docx: '.docx', dokuwiki: '.txt', dzslides: '.html',
  epub: '.epub', epub2: '.epub', epub3: '.epub', fb2: '.fb2', gfm: '.md', html: '.html', html4: '.html', html5: '.html',
  icml: '.icml', ipynb: '.ipynb', jats: '.xml', jira: '.txt', json: '.json', latex: '.tex', man: '.1', markdown: '.md',
  markdown_github: '.md', markdown_mmd: '.md', markdown_phpextra: '.md', markdown_strict: '.md', mediawiki: '.wiki',
  ms: '.ms', muse: '.muse', native: '.hs', odt: '.odt', opendocument: '.xml', opml: '.opml', org: '.org', pdf: '.pdf',
  plain: '.txt', pptx: '.pptx', revealjs: '.html', rst: '.rst', s5: '.html', slideous: '.html', slidy: '.html',
  tei: '.xml', texinfo: '.texi', textile: '.textile', typst: '.typ', xwiki: '.txt', zimwiki: '.txt', chunkedhtml: '',
  ansi: '.txt', biblatex: '.bib', bibtex: '.bib', csljson: '.json', haddock: '.hs', markua: '.md', jats_archiving: '.xml',
  jats_articleauthoring: '.xml', jats_publishing: '.xml',
};

/** File extension for an output format (strips pandoc extension suffixes like `+smart`). */
export function extensionForFormat(to: string): string {
  const base = to.split(/[+-]/)[0] ?? to;
  if (base.endsWith('.lua')) return '.txt';
  return EXTENSIONS[base] ?? `.${base}`;
}

const INPUT_BY_EXT: Record<string, string> = {
  '.md': 'markdown', '.markdown': 'markdown', '.mdown': 'markdown', '.mkd': 'markdown', '.rst': 'rst', '.org': 'org',
  '.textile': 'textile', '.html': 'html', '.htm': 'html', '.docx': 'docx', '.odt': 'odt', '.epub': 'epub', '.tex': 'latex',
  '.ipynb': 'ipynb', '.typ': 'typst', '.dj': 'djot', '.adoc': 'asciidoc', '.wiki': 'mediawiki', '.opml': 'opml',
  '.fb2': 'fb2', '.json': 'json', '.csv': 'csv', '.tsv': 'tsv', '.bib': 'biblatex', '.rtf': 'rtf', '.xml': 'docbook',
  '.man': 'man', '.1': 'man', '.t2t': 't2t', '.muse': 'muse',
};

/** Input format pandoc would use for a file, by extension (undefined: let pandoc decide / unknown). */
export function inputFormatForFile(file: string): string | undefined {
  const dot = file.lastIndexOf('.');
  if (dot < 0) return undefined;
  return INPUT_BY_EXT[file.slice(dot).toLowerCase()];
}

/** Formats the import command accepts (binary or rich sources pandoc reads). */
export const IMPORT_EXTENSIONS = ['.docx', '.html', '.htm', '.odt', '.epub', '.rtf', '.tex', '.rst', '.org', '.ipynb', '.typ', '.fb2', '.opml'];

/** Extensions batch conversion considers as convertible documents. */
export const BATCH_EXTENSIONS = ['.md', '.markdown', '.mdown', '.mkd', '.rst', '.org', '.textile', '.html', '.htm', '.docx', '.odt', '.epub', '.tex', '.ipynb', '.typ', '.dj', '.adoc'];
