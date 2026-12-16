/** Hints a document's YAML front matter gives about citations, without a YAML parser pass. */
export interface CitationHints {
  hasBibliography: boolean;
  hasReferences: boolean;
  hasCsl: boolean;
}

/**
 * Look at a leading YAML block (`---` … `---`/`...`) for `bibliography:`, `references:` and `csl:`.
 * Line-based on purpose: it decides whether to add `--citeproc`; pandoc itself reads the values.
 */
export function frontMatterCitationHints(text: string): CitationHints {
  const none: CitationHints = { hasBibliography: false, hasReferences: false, hasCsl: false };
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  let i = 0;
  while (i < lines.length && (lines[i] ?? '').trim() === '') i++;
  if ((lines[i] ?? '').trim() !== '---') return none;
  i++;
  const hints = { ...none };
  for (; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const t = line.trim();
    if (t === '---' || t === '...') break;
    if (/^bibliography\s*:/.test(line)) hints.hasBibliography = true;
    else if (/^references\s*:/.test(line)) hints.hasReferences = true;
    else if (/^csl\s*:/.test(line)) hints.hasCsl = true;
  }
  return hints;
}
