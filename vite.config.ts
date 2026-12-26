import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import type { Connect, Plugin, ResolvedConfig } from 'vite';
import { defineConfig } from 'vitest/config';
import { appPolicy, headersFor } from './src/securityPolicies.ts';

const root = path.dirname(fileURLToPath(import.meta.url));
const pyodideDir = path.join(root, 'node_modules/pyodide');

/**
 * Serves the Pyodide runtime from node_modules at /pyodide/ in dev and copies it
 * into the build, so Python runs without a CDN.
 */
function servePyodide(): Plugin {
  const types: Record<string, string> = {
    '.mjs': 'text/javascript',
    '.js': 'text/javascript',
    '.wasm': 'application/wasm',
    '.json': 'application/json',
    '.zip': 'application/zip',
  };
  return {
    name: 'serve-pyodide',
    configureServer(server) {
      server.middlewares.use('/pyodide', (req, res, next) => {
        const file = path.join(pyodideDir, (req.url ?? '/').split('?')[0] ?? '/');
        if (!file.startsWith(pyodideDir) || !existsSync(file) || !statSync(file).isFile()) {
          next();
          return;
        }
        res.setHeader('Content-Type', types[path.extname(file)] ?? 'application/octet-stream');
        createReadStream(file).pipe(res);
      });
    },
    generateBundle() {
      for (const name of readdirSync(pyodideDir)) {
        if (!/\.(mjs|wasm|json|zip)$/.test(name) || name === 'package.json') {
          continue;
        }
        this.emitFile({
          type: 'asset',
          fileName: `pyodide/${name}`,
          source: readFileSync(path.join(pyodideDir, name)),
        });
      }
    },
  };
}

/** Sends the security headers in dev and preview, and puts the app's own policy in its page. */
function securityPolicies(): Plugin {
  let config: ResolvedConfig;
  const setHeaders: Connect.NextHandleFunction = (req, res, next) => {
    for (const [name, value] of headersFor((req.url ?? '/').split('?')[0] ?? '/')) {
      res.setHeader(name, value);
    }
    next();
  };
  return {
    name: 'security-policies',
    configResolved(resolved) {
      config = resolved;
    },
    configureServer: (server) => void server.middlewares.use(setHeaders),
    configurePreviewServer: (server) => void server.middlewares.use(setHeaders),
    transformIndexHtml: {
      /* Last, so it sees the inline scripts that other plugins add. */
      order: 'post',
      handler(html, { path: page }) {
        if (page !== '/index.html') {
          return;
        }
        const content = appPolicy(html, config.env['VITE_JAVA_ORIGIN'] as string | undefined);
        return [
          {
            tag: 'meta',
            attrs: { 'http-equiv': 'Content-Security-Policy', content },
            injectTo: 'head-prepend',
          },
        ];
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), servePyodide(), securityPolicies()],
  resolve: {
    alias: {
      '@': path.join(root, 'src'),
      /* just-bash's browser build imports it for gzip, which no drill uses. */
      'node:zlib': path.join(root, 'src/languages/bash/noZlib.ts'),
    },
  },
  worker: { format: 'es' },
  /* Only a worker imports it, so the dev server would find it late and reload the page. */
  optimizeDeps: { include: ['just-bash/browser'] },
  /*
   * The app is at localhost and Java at 127.0.0.1 (see languages/java/runner/origins.ts). By
   * default the server may answer only one of the two.
   */
  server: { host: '127.0.0.1', port: 5199, strictPort: true },
  build: {
    rolldownOptions: {
      input: [path.join(root, 'index.html'), path.join(root, 'java-runner.html')],
    },
  },
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
  },
});
