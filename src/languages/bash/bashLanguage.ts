import type { LanguageModule } from '@/core/ports/language';
import { loadBashPack } from '@/languages/bash/bashContent';
import { BashRuntime } from '@/languages/bash/BashRuntime';
import { createBashWorker } from '@/languages/bash/BashWorker';

/*
 * Bash's content and runtime. The composition root imports this file dynamically, so the
 * content below is only downloaded when Bash is opened.
 */
const files = import.meta.glob<string>(
  ['/content/bash/core/**/*.yaml', '/content/bash/core/overviews/*.md'],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  },
);

export function createBash(): LanguageModule {
  return {
    content: loadBashPack(Object.entries(files).map(([path, text]) => ({ path, text }))),
    runtime: new BashRuntime(createBashWorker()),
  };
}
