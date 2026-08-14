import { defineConfig } from 'vite';

// Deployed to https://harshi79.github.io/cod-in-browser/ , so assets must be
// requested from that sub-path. Local dev/preview still serve from root.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/cod-in-browser/' : '/',
  server: { host: '0.0.0.0', port: 5173, strictPort: true, allowedHosts: true },
  preview: { host: '0.0.0.0', port: 5173, allowedHosts: true },
  // Built site is committed to docs/ so GitHub Pages can serve it straight
  // from this branch (Settings > Pages > Source: this branch, folder /docs).
  build: { outDir: 'docs', assetsDir: 'assets', emptyOutDir: true, chunkSizeWarningLimit: 1200 },
}));
