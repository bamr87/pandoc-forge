import { describe, expect, it } from 'vitest';
import { buildPreviewHtml, rewriteLocalResources } from './preview.js';

describe('rewriteLocalResources', () => {
  it('rewrites relative src/href and leaves absolute, data and anchor links alone', () => {
    const html = '<img src="img/a.png"><a href="https://x.y/z">x</a><a href="#top">t</a><img src="data:image/png;base64,AA"><video poster=\'p.jpg\'></video><link href="style.css">';
    const out = rewriteLocalResources(html, (rel) => `vscode-webview://w/${rel}`);
    expect(out).toContain('src="vscode-webview://w/img/a.png"');
    expect(out).toContain('href="https://x.y/z"');
    expect(out).toContain('href="#top"');
    expect(out).toContain('src="data:image/png;base64,AA"');
    expect(out).toContain("poster='vscode-webview://w/p.jpg'");
    expect(out).toContain('href="vscode-webview://w/style.css"');
  });
});

describe('buildPreviewHtml', () => {
  it('locks the CSP to local resources and a nonce, and escapes the title', () => {
    const html = buildPreviewHtml({ body: '<p>hi</p>', cspSource: 'vscode-webview://t', nonce: 'N0NCE', cssUri: 'vscode-webview://t/preview.css', title: '<b>x</b>', status: 'ok' });
    expect(html).toContain(`default-src 'none'`);
    expect(html).toContain(`img-src vscode-webview://t data: blob:`);
    expect(html).toContain(`script-src 'nonce-N0NCE'`);
    expect(html).not.toMatch(/script-src[^;]*unsafe/);
    expect(html).not.toMatch(/connect-src/);
    expect(html).toContain('<title>&lt;b&gt;x&lt;/b&gt;</title>');
    expect(html).toContain('<script nonce="N0NCE">');
    expect(html).toContain('<p>hi</p>');
    expect(html).toContain('class="forge-status">ok<');
  });
});
