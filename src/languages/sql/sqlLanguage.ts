import type { LanguageModule } from '@/core/ports/language';
import type { PyodideWorker } from '@/languages/pyodide/PyodideWorker';
import { loadSqlPack } from '@/languages/sql/sqlContent';
import { SqlRuntime } from '@/languages/sql/SqlRuntime';

/*
 * SQL's content and runtime. The composition root imports this file dynamically, so the
 * content below is only downloaded when SQL is opened.
 */
const files = import.meta.glob<string>(
  ['/content/sql/core/**/*.yaml', '/content/sql/core/overviews/*.md'],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  },
);

export function createSql(pyodide: PyodideWorker): LanguageModule {
  return {
    content: loadSqlPack(Object.entries(files).map(([path, text]) => ({ path, text }))),
    runtime: new SqlRuntime(pyodide),
  };
}
