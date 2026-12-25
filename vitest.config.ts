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
    include: [
      'packages/**/*.test.ts',
      'apps/**/src/**/*.test.ts',
      'apps/**/tests/*.unit.test.ts',
      'services/**/tests/*.unit.test.ts',
      'functions/tests/*.unit.test.ts',
    ],
  },
});
