/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages proje sayfası /<repo>/ altında yayınlanır.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/grafik-3d/' : '/',
  plugins: [react()],
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
}));
