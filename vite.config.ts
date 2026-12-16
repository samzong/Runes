import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/postcss';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

import downloads from './public/downloads/manifest.json';

const assetCounts = Object.fromEntries(
  downloads.identities.map(({ slug, packages }) => [slug, packages.complete.files]),
);

export default defineConfig({
  define: { __ASSET_COUNTS__: JSON.stringify(assetCounts) },
  css: { postcss: { plugins: [tailwindcss()] } },
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('.', import.meta.url)),
    },
  },
});
