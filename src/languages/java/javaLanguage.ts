import type { LanguageModule } from '@/core/ports/language';
import { loadJavaPack } from '@/languages/java/javaContent';
import { JavaRuntime } from '@/languages/java/JavaRuntime';
import { createJavaWorker } from '@/languages/java/JavaWorker';

/*
 * Java's content and runtime. The composition root imports this file dynamically, so the
 * content below is only downloaded when Java is opened.
 */
const files = import.meta.glob<string>(
  ['/content/java/core/**/*.yaml', '/content/java/core/overviews/*.md'],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  },
);

export function createJava(): LanguageModule {
  return {
    content: loadJavaPack(Object.entries(files).map(([path, text]) => ({ path, text }))),
    runtime: new JavaRuntime(createJavaWorker()),
  };
}
