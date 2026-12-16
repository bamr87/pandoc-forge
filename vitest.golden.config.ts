import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const here = (p: string): string => fileURLToPath(new URL(p, import.meta.url));

// Golden tests run the real pandoc. They skip themselves when pandoc is absent unless
// PANDOC_REQUIRED=1 (set in CI), so a developer machine without pandoc stays green.
export default defineConfig({
  resolve: {
    alias: [
      { find: /^@pandoc-forge\/core\/testing$/, replacement: here('./packages/core/src/testing.ts') },
      { find: /^@pandoc-forge\/core$/, replacement: here('./packages/core/src/index.ts') },
    ],
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    testTimeout: 60_000,
    hookTimeout: 60_000,
    passWithNoTests: true,
  },
});
