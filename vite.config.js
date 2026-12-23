import { defineConfig } from 'vite';
import { readdirSync, existsSync, statSync, writeFileSync } from 'node:fs';
import { resolve, dirname, relative, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));

function precacheManifestPlugin() {
  return {
    name: 'eldoret-precache-manifest',
    apply: 'build',
    closeBundle() {
      const distDir = resolve(root, 'dist');
      if (!existsSync(distDir)) return;
      const urls = ['./'];
      const walk = (dir) => {
        for (const entry of readdirSync(dir)) {
          const full = join(dir, entry);
          const st = statSync(full);
          if (st.isDirectory()) {
            walk(full);
          } else {
            const rel = relative(distDir, full).replace(/\\/g, '/');
            if (rel === 'sw.js' || rel === 'precache-manifest.json') continue;
            urls.push('./' + rel);
          }
        }
      };
      walk(distDir);
      writeFileSync(join(distDir, 'precache-manifest.json'), JSON.stringify(urls, null, 2));
    },
  };
}

export default defineConfig({
  base: './',
  publicDir: 'public',
  plugins: [precacheManifestPlugin()],
  server: { port: 5174, host: true },
  preview: { port: 4174, host: true },
  build: {
    target: 'es2020',
    outDir: 'dist',
    emptyOutDir: true,
    assetsInlineLimit: 4096,
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      input: {
        main: resolve(root, 'index.html'),
      },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three';
        },
      },
    },
  },
});
