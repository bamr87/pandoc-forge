import { describe, expect, it } from 'vitest';
import { doctor, formatDoctorReport } from './doctor.js';
import { createMockRunner } from './testing.js';

describe('doctor', () => {
  it('reports a found pandoc, engines and trust state', async () => {
    const runner = createMockRunner({ pandocVersion: '3.14' });
    const exists = async (p: string): Promise<boolean> => ['/usr/bin/pandoc', '/usr/bin/typst'].includes(p);
    const r = await doctor({ runner, env: { PATH: '/usr/bin' }, platform: 'linux', homedir: '/h', exists, workspaceTrusted: true, bundledFilters: ['admonitions'] });
    expect(r.pandoc.found).toBe(true);
    expect(r.pdfEngines['typst']).toBe('/usr/bin/typst');
    expect(r.tools['pandoc-crossref']).toBeUndefined();
    const text = formatDoctorReport(r);
    expect(text).toMatch(/pandoc: 3\.14 at \/usr\/bin\/pandoc/);
    expect(text).toMatch(/typst \(\/usr\/bin\/typst\)/);
    expect(text).toMatch(/pandoc-crossref: not installed/);
    expect(text).toMatch(/trusted \(filters and plugins may run\)/);
  });
  it('reports a missing pandoc with help', async () => {
    const runner = createMockRunner({ pandocVersion: null });
    const r = await doctor({ runner, env: { PATH: '/nowhere' }, platform: 'linux', homedir: '/h', exists: async () => false });
    expect(r.pandoc.found).toBe(false);
    expect(formatDoctorReport(r)).toMatch(/NOT FOUND/);
    expect(formatDoctorReport(r)).toMatch(/untrusted or limited/);
  });
});
