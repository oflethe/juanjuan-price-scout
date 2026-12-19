// GitHub Pages 靜態版建置設定（與 Sites／Worker 版 vite.config.ts 分開，互不影響）。
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('.', import.meta.url));
export default defineConfig({
  root: 'static',
  base: process.env.PAGES_BASE || '/juanjuan-price-scout/',
  plugins: [react()],
  resolve: { alias: { '@': root } },
  css: { postcss: { plugins: [] } },
  build: { outDir: '../dist-static', emptyOutDir: true },
});
