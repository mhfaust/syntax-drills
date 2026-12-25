import type { LanguageModule } from '@/core/ports/language';
import { loadJsPack } from '@/languages/javascript/jsContent';
import { JsRuntime } from '@/languages/javascript/JsRuntime';
import { createJsWorker } from '@/languages/javascript/JsWorker';

/*
 * JavaScript's content and runtime. The composition root imports this file dynamically, so the
 * content below is only downloaded when JavaScript is opened.
 */
const files = import.meta.glob<string>(
  ['/content/javascript/core/**/*.yaml', '/content/javascript/core/overviews/*.md'],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  },
);

export function createJavaScript(): LanguageModule {
  return {
    content: loadJsPack(Object.entries(files).map(([path, text]) => ({ path, text }))),
    runtime: new JsRuntime(createJsWorker()),
  };
}
