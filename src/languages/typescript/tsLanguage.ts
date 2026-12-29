import type { LanguageModule } from '@/core/ports/language';
import { loadTsPack } from '@/languages/typescript/tsContent';
import { TsRuntime } from '@/languages/typescript/TsRuntime';
import { createTsWorker } from '@/languages/typescript/TsWorker';

/*
 * TypeScript's content and runtime. The composition root imports this file dynamically, so the
 * content below is only downloaded when TypeScript is opened.
 */
const files = import.meta.glob<string>(
  ['/content/typescript/core/**/*.yaml', '/content/typescript/core/overviews/*.md'],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  },
);

export function createTypeScript(): LanguageModule {
  return {
    content: loadTsPack(Object.entries(files).map(([path, text]) => ({ path, text }))),
    runtime: new TsRuntime(createTsWorker()),
  };
}
