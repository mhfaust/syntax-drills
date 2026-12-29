/*
 * The type definitions of the language's own library, up to ES2023, as text. Only the worker (and
 * tests) import this: Vite puts them all in the file it's imported from.
 */
const files = import.meta.glob<string>(
  [
    '/node_modules/typescript-js/lib/lib.es5.d.ts',
    '/node_modules/typescript-js/lib/lib.decorators*.d.ts',
    '/node_modules/typescript-js/lib/lib.es201*.d.ts',
    '/node_modules/typescript-js/lib/lib.es202[0-3]*.d.ts',
    '!/node_modules/typescript-js/lib/*.full.d.ts',
  ],
  { query: '?raw', import: 'default', eager: true },
);

export const LIBS: ReadonlyMap<string, string> = new Map(
  Object.entries(files).map(([path, text]) => [path.replace(/^.*\//, ''), text]),
);
