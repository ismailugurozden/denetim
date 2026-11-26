import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@isohaccp/compiler-core': path.resolve(__dirname, 'packages/compiler-core/src/index.ts'),
      '@isohaccp/rule-packs': path.resolve(__dirname, 'packages/rule-packs/src/index.ts'),
      '@isohaccp/backend': path.resolve(__dirname, 'backend/src/app.ts')
    }
  },
  test: {
    globals: false,
    environment: 'node',
    include: ['tests/**/*.test.{ts,tsx}'],
    exclude: ['tests/e2e/**', '**/node_modules/**'],
    testTimeout: 30000,
    hookTimeout: 30000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      include: ['packages/*/src/**/*.ts', 'backend/src/**/*.ts']
    }
  }
});
