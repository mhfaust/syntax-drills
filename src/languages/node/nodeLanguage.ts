import type { LanguageModule } from '@/core/ports/language';
import { loadNodePack } from '@/languages/node/nodeContent';
import { NodeRuntime } from '@/languages/node/NodeRuntime';
import { createNodeWorker } from '@/languages/node/NodeWorker';

/*
 * Node's content and runtime. The composition root imports this file dynamically, so the
 * content below is only downloaded when Node is opened.
 */
const files = import.meta.glob<string>(
  ['/content/node/core/**/*.yaml', '/content/node/core/**/*.md'],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  },
);

export function createNode(): LanguageModule {
  return {
    content: loadNodePack(Object.entries(files).map(([path, text]) => ({ path, text }))),
    runtime: new NodeRuntime(createNodeWorker()),
  };
}
