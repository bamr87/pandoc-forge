export const CORE_NAME = '@pandoc-forge/core';
export const MIN_PANDOC_VERSION = '3.1';
export const PLUGIN_API_VERSION = 1;
export const INSTALL_HELP =
  'pandoc was not found. Install it from https://pandoc.org/installing.html ' +
  '(macOS: brew install pandoc · Debian/Ubuntu: apt install pandoc · Windows: winget install JohnMacFarlane.Pandoc) ' +
  'or set the pandoc path in the settings. pandoc-forge never installs it for you.';

/** Compare two dotted version strings numerically. */
export function compareVersions(a: string, b: string): number {
  const pa = parseVersionParts(a);
  const pb = parseVersionParts(b);
  const n = Math.max(pa.length, pb.length);
  for (let i = 0; i < n; i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

export function parseVersionParts(v: string): number[] {
  return v
    .split('.')
    .map((s) => Number.parseInt(s, 10))
    .filter((n) => Number.isFinite(n));
}

export function isSupportedVersion(version: string, min: string = MIN_PANDOC_VERSION): boolean {
  return compareVersions(version, min) >= 0;
}
