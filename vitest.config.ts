import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./test/setup.ts'],
    include: ['test/**/*.spec.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      reportsDirectory: './coverage',
      include: [
        'src/config/**',
        'src/utils/**',
        'src/components/**',
        'src/features/**',
      ],
      exclude: [
        '**/*.model.ts',
        '**/mdl_*.ts',
        '**/index.ts',
      ],
      thresholds: {
        lines: 90,
      },
    },
  },
});

