import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@ghana-apps/core': path.resolve(__dirname, 'packages/ghana-core/src/index.ts'),
    },
  },
  test: {
    environment: 'node',
    include: ['apps/**/tests/*.rules.test.ts'],
    testTimeout: 20000,
  },
});
