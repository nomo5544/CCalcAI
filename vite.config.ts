import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          if (fs.existsSync(distDir)) {
            fs.writeFileSync(path.resolve(distDir, '.nojekyll'), '');
            const idxFile = path.resolve(distDir, 'index.html');
            if (fs.existsSync(idxFile)) {
              fs.copyFileSync(idxFile, path.resolve(distDir, '404.html'));
            }

            // Inject complete precache asset list into dist/sw.js for full offline operation
            const swFile = path.resolve(distDir, 'sw.js');
            if (fs.existsSync(swFile)) {
              const collected: string[] = [];
              const walk = (dir: string) => {
                for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
                  const full = path.join(dir, entry.name);
                  if (entry.isDirectory()) {
                    walk(full);
                    continue;
                  }
                  const rel = path.relative(distDir, full).replace(/\\/g, '/');
                  if (
                    rel === 'sw.js' ||
                    rel === '404.html' ||
                    rel === '.nojekyll' ||
                    rel.endsWith('.map')
                  ) {
                    continue;
                  }
                  if (/\.(js|css|html|svg|png|webp|ico|woff2?|webmanifest)$/i.test(rel)) {
                    collected.push(`./${rel}`);
                  }
                }
              };
              walk(distDir);
              const unique = Array.from(new Set(collected)).sort();
              const versionTag = `nutriai-cache-v6-${Date.now().toString(36)}`;
              let swContent = fs.readFileSync(swFile, 'utf8');
              swContent = swContent.replace(
                /'\/\*__CACHE_VERSION__\*\/[^']*'/,
                `'${versionTag}'`
              );
              swContent = swContent.replace(
                '/*__PRECACHE_ASSETS__*/',
                unique.map((u) => JSON.stringify(u)).join(',\n  ')
              );
              fs.writeFileSync(swFile, swContent, 'utf8');
            }
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
