import { defineConfig } from 'vitest/config';
import { serviceWorker } from './pwa/plugin';

// base './' keeps asset paths relative, so the same build can later be
// wrapped by Tauri (Windows) or Capacitor (Android) without changes.
export default defineConfig({
  base: './',
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  worker: { format: 'es' },
  plugins: [serviceWorker()],
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
