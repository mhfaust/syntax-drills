import { createEngine, type Engine } from '@/core/engine/engine';
import type { LanguageId } from '@/core/model/ids';
import type { LanguageModule } from '@/core/ports/language';

/** The services that differ per language. */
export type LanguageServices = LanguageModule & { engine: Engine };

export type Languages = {
  /** Every available language; the first is the default. */
  ids: readonly LanguageId[];
  /** The same languages with their names, for choosing one without loading it. */
  available: readonly { id: LanguageId; name: string }[];
  /** Loads a language the first time it's asked for, and starts its runtime. */
  load(id: LanguageId): Promise<LanguageServices>;
};

export function createLanguages(
  modules: Record<LanguageId, { name: string; load: () => Promise<LanguageModule> }>,
): Languages {
  const loaded = new Map<LanguageId, Promise<LanguageServices>>();

  async function open(id: LanguageId): Promise<LanguageServices> {
    const module = modules[id];
    if (!module) {
      throw new Error(`Unknown language ${id}`);
    }
    const { content, runtime } = await module.load();
    /* Start the runtime downloading right away; the first exercise needs it. */
    void runtime.load();
    return { content, runtime, engine: await createEngine(content) };
  }

  return {
    ids: Object.keys(modules),
    available: Object.entries(modules).map(([id, { name }]) => ({ id, name })),
    load(id) {
      let services = loaded.get(id);
      if (!services) {
        services = open(id);
        loaded.set(id, services);
        /* Forget a failed load (e.g. offline), so opening the language again retries it. */
        services.catch(() => loaded.delete(id));
      }
      return services;
    },
  };
}
