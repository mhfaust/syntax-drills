/*
 * Module boundaries (see docs/architecture.md). `npm run boundaries` fails on any violation.
 *
 *   core/        pure TypeScript; imports nothing outside core/ (libraries like ts-fsrs are fine)
 *   languages/   language runtimes; may import core/model and core/ports only
 *   adapters/    storage, identity; may import core/model and core/ports only
 *   app/         React UI; may import core/ but never languages/ or adapters/ directly
 *   app/ui/      reusable components that know nothing of the app; import only each other
 *   ../server/   the sync API; shares nothing with src/, only the format of its requests
 *   ../api/      Vercel's entry points to server/
 *   composition-root.ts and main.tsx wire everything together and may import anything
 */
module.exports = {
  forbidden: [
    {
      name: 'core-is-pure',
      severity: 'error',
      from: { path: '^src/core/' },
      to: { path: '^src/(app|languages|adapters|composition-root)|react|codemirror|pyodide' },
    },
    {
      name: 'languages-use-core-contracts-only',
      severity: 'error',
      from: { path: '^src/languages/' },
      to: { path: '^src/(app|adapters|composition-root|core/engine|core/events)' },
    },
    {
      name: 'adapters-use-core-contracts-only',
      severity: 'error',
      from: { path: '^src/adapters/' },
      to: { path: '^src/(app|languages|composition-root|core/engine|core/events)' },
    },
    {
      name: 'app-depends-on-ports-not-implementations',
      severity: 'error',
      from: { path: '^src/app/' },
      to: { path: '^src/(languages|adapters|composition-root)' },
    },
    {
      name: 'ui-knows-nothing-of-the-app',
      severity: 'error',
      from: { path: '^src/app/ui/' },
      to: { path: '^src/', pathNot: '^src/app/ui/' },
    },
    {
      name: 'server-and-app-are-separate',
      severity: 'error',
      from: { path: '^(server|api)/' },
      to: { path: '^src/' },
    },
    {
      name: 'app-and-server-are-separate',
      severity: 'error',
      from: { path: '^src/' },
      to: { path: '^(server|api)/' },
    },
    {
      name: 'no-circular',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    parser: 'swc',
    doNotFollow: { path: 'node_modules' },
    tsConfig: { fileName: 'tsconfig.json' },
    exclude: { path: '\\.test\\.ts$|testFixtures' },
  },
};
