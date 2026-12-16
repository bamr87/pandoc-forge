import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const here = (p: string): string => fileURLToPath(new URL(p, import.meta.url));

// Unit tests only. The core is imported from source so no build step is needed, and the
// `vscode` module is replaced by a mock so the extension's logic runs under Node.
export default defineConfig({
  resolve: {
    alias: [
      { find: /^@pandoc-forge\/core\/testing$/, replacement: here('./packages/core/src/testing.ts') },
      { find: /^@pandoc-forge\/core$/, replacement: here('./packages/core/src/index.ts') },
      { find: /^vscode$/, replacement: here('./packages/vscode/src/test/mocks/vscode.ts') },
    ],
  },
  test: {
    include: ['packages/*/src/**/*.test.ts'],
    environment: 'node',
    clearMocks: true,
    passWithNoTests: true,
  },
});
