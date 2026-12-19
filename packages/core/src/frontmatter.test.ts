import { describe, expect, it } from 'vitest';
import { frontMatterCitationHints } from './frontmatter.js';

describe('frontMatterCitationHints', () => {
  it('detects bibliography, references and csl keys in a leading YAML block', () => {
    const h = frontMatterCitationHints('---\ntitle: x\nbibliography: refs.bib\ncsl: apa.csl\n---\n\nBody\n');
    expect(h).toEqual({ hasBibliography: true, hasReferences: false, hasCsl: true });
    expect(frontMatterCitationHints('---\nreferences:\n- id: a\n---\n')).toMatchObject({ hasReferences: true });
  });
  it('ignores keys outside the block', () => {
    expect(frontMatterCitationHints('Body\n\nbibliography: nope\n')).toEqual({ hasBibliography: false, hasReferences: false, hasCsl: false });
    expect(frontMatterCitationHints('---\ntitle: x\n---\nbibliography: later\n')).toMatchObject({ hasBibliography: false });
  });
});
