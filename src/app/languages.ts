import { createEngine, type Engine } from '@/core/engine/engine';
import type { LanguageId } from '@/core/model/ids';
import type { LanguageModule } from '@/core/ports/language';

/** The services that differ per language. */
export type LanguageServices = LanguageModule & { engine: Engine };

export type Languages = {
  /** Every available language. */
  ids: readonly LanguageId[];
  /** The same languages with their names, for choosing one without loading it. */
  available: readonly { id: LanguageId; name: string }[];
  /** Loads a language's content the first time it's asked for, without starting its runtime. */
  open(id: LanguageId): Promise<LanguageServices>;
  /** Opens a language to practice it, so its runtime starts too. */
  load(id: LanguageId): Promise<LanguageServices>;
};

export function createLanguages(
  modules: Record<LanguageId, { name: string; load: () => Promise<LanguageModule> }>,
): Languages {
  const opened = new Map<LanguageId, Promise<LanguageServices>>();
  const started = new Set<LanguageId>();

  async function create(id: LanguageId): Promise<LanguageServices> {
    const module = modules[id];
    if (!module) {
      throw new Error(`Unknown language ${id}`);
    }
    const { content, runtime } = await module.load();
    return { content, runtime, engine: await createEngine(content) };
  }

  function open(id: LanguageId): Promise<LanguageServices> {
    let services = opened.get(id);
    if (!services) {
      services = create(id);
      opened.set(id, services);
      /* Forget a failed load (e.g. offline), so opening the language again retries it. */
      services.catch(() => opened.delete(id));
    }
    return services;
  }

  return {
    ids: Object.keys(modules),
    available: Object.entries(modules).map(([id, { name }]) => ({ id, name })),
    open,
    async load(id) {
      const services = await open(id);
      /* Start the runtime downloading right away; the first exercise needs it. */
      if (!started.has(id)) {
        started.add(id);
        /* If this fails, the first exercise tries again and shows the error. */
        services.runtime.load().catch(() => {});
      }
      return services;
    },
  };
}
