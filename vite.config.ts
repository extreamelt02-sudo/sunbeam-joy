import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { type Plugin, build as viteBuild, defineConfig } from 'vite';

let isBuildingStandalone = false;

async function createStandaloneHtmlBundle(rootDir: string): Promise<string> {
  isBuildingStandalone = true;
  try {
    const result = await viteBuild({
      root: rootDir,
      configFile: false,
      publicDir: false,
      logLevel: 'silent',
      define: {
        __SUNBEAM_INCLUDE_ADMIN__: 'false',
      },
      plugins: [react(), tailwindcss()],
      resolve: {
        alias: {
          '@': path.resolve(rootDir, '.'),
        },
      },
      build: {
        write: false,
        assetsInlineLimit: 5 * 1024 * 1024,
        cssCodeSplit: false,
        rollupOptions: {
          output: {
            format: 'iife',
            codeSplitting: false,
            entryFileNames: 'bundle.js',
            assetFileNames: 'bundle.[ext]',
          } as Record<string, unknown>,
        },
      },
    });

    const first = Array.isArray(result) ? result[0] : result;
    if (!first || !('output' in first)) {
      throw new Error('Standalone HTML build did not produce output chunks.');
    }

    let html = '';
    let css = '';
    let js = '';

    for (const item of first.output) {
      if (item.type === 'asset' && item.fileName === 'index.html') {
        html =
          typeof item.source === 'string'
            ? item.source
            : Buffer.from(item.source).toString('utf-8');
      } else if (item.type === 'asset' && item.fileName.endsWith('.css')) {
        const piece =
          typeof item.source === 'string'
            ? item.source
            : Buffer.from(item.source).toString('utf-8');
        css += piece + '\n';
      } else if (item.type === 'chunk' && item.fileName.endsWith('.js')) {
        js += item.code + '\n';
      }
    }

    if (!html || !js) {
      throw new Error('Missing HTML or JS output during standalone bundle.');
    }

    html = html.replace('<html lang="en">', '<html lang="en" data-sunbeam-standalone="true">');
    html = html.replace(/<link[^>]*rel="stylesheet"[^>]*>/gi, '');
    html = html.replace(/<script[^>]*src="[^"]*bundle\.js"[^>]*><\/script>/gi, '');

    if (css.trim()) {
      const safeCss = css.replace(/<\/style/gi, '<\\/style');
      html = html.replace('</head>', () => `  <style>\n${safeCss}\n  </style>\n</head>`);
    }

    const safeJs = js.replace(/<\/script/gi, '<\\/script');
    html = html.replace('</body>', () => `  <script>\n${safeJs}\n  </script>\n</body>`);

    return html;
  } finally {
    isBuildingStandalone = false;
  }
}

function standaloneHtmlPlugin(rootDir: string): Plugin {
  let cachedHtml: string | null = null;
  let inflight: Promise<string> | null = null;

  const getOrBuild = async (): Promise<string> => {
    if (cachedHtml) return cachedHtml;
    if (!inflight) {
      inflight = createStandaloneHtmlBundle(rootDir)
        .then((html) => {
          cachedHtml = html;
          return html;
        })
        .finally(() => {
          inflight = null;
        });
    }
    return inflight;
  };

  return {
    name: 'sunbeam-standalone-html-bundler',
    configureServer(server) {
      const invalidate = (filePath: string) => {
        if (filePath.includes('__admin_clean_export')) {
          return;
        }
        cachedHtml = null;
      };
      server.watcher.on('change', invalidate);
      server.watcher.on('add', invalidate);
      server.watcher.on('unlink', invalidate);

      server.middlewares.use(async (req, res, next) => {
        const cleanUrl = (req.url || '').split('?')[0];
        if (cleanUrl !== '/__admin_clean_export.html') {
          next();
          return;
        }
        try {
          const html = await getOrBuild();
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.setHeader('Content-Disposition', 'attachment; filename="index.html"');
          res.setHeader('Cache-Control', 'no-store');
          res.end(html);
        } catch (error) {
          next(error);
        }
      });
    },
    async closeBundle(error?: Error) {
      if (error || isBuildingStandalone) return;
      const distDir = path.resolve(rootDir, 'dist');
      if (!fs.existsSync(distDir)) return;

      const html = await createStandaloneHtmlBundle(rootDir);
      fs.writeFileSync(path.resolve(distDir, '__admin_clean_export.html'), html, 'utf-8');
    },
  };
}

export default defineConfig(() => {
  return {
    define: {
      __SUNBEAM_INCLUDE_ADMIN__: 'true',
    },
    plugins: [
      react(),
      tailwindcss(),
      standaloneHtmlPlugin(__dirname),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error || isBuildingStandalone) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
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
