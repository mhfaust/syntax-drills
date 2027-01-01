import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import type { Connect, Plugin, ResolvedConfig } from 'vite';
import { defineConfig } from 'vitest/config';
import { apiServer } from './server/vitePlugin.ts';
import { appPolicy, headersFor } from './src/securityPolicies.ts';

const root = path.dirname(fileURLToPath(import.meta.url));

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

/** The Node modules that memfs, the Node drills' file system, gets in the browser instead. */
const memfsStandIns = path.join(root, 'src/languages/node/memfsBuiltins.ts');
const memfsBuiltins = Object.fromEntries(
  Object.entries({
    path: 'path-browserify',
    events: 'events/events.js',
    'internal/buffer': memfsStandIns,
    stream: memfsStandIns,
    url: memfsStandIns,
  }).map(([name, replacement]) => [`@jsonjoy.com/fs-node-builtins/lib/${name}`, replacement]),
);

export default defineConfig({
  plugins: [
    react(),
    securityPolicies(),
    apiServer({
      sync: path.join(root, '.data/sync.db'),
      feedback: path.join(root, '.data/feedback.db'),
    }),
  ],
  /* Feedback says which version of the app it's about. Vercel sets the commit when it builds. */
  define: {
    'import.meta.env.VITE_COMMIT': JSON.stringify(
      process.env['VERCEL_GIT_COMMIT_SHA']?.slice(0, 10) || 'dev',
    ),
  },
  resolve: {
    alias: {
      '@': path.join(root, 'src'),
      /* just-bash's browser build imports it for gzip, which no drill uses. */
      'node:zlib': path.join(root, 'src/languages/bash/noZlib.ts'),
      ...memfsBuiltins,
    },
  },
  /* One file each: the workers that run learner code aren't allowed to load any others. */
  worker: { format: 'es', rolldownOptions: { output: { codeSplitting: false } } },
  /* Only workers import these, so the dev server would find them late and reload the page. */
  optimizeDeps: {
    include: [
      'just-bash/browser',
      'typescript-js',
      'pyodide',
      'pyodide/pyodide.asm.mjs',
      'memfs',
      'path-browserify',
      'events/events.js',
    ],
  },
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
    include: ['src/**/*.test.ts', 'server/**/*.test.ts', 'scripts/**/*.test.ts'],
  },
});
