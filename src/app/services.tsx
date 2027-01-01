import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { Languages, LanguageServices } from '@/app/languages';
import type { EventBus } from '@/core/events';
import type { Clock } from '@/core/ports/clock';
import type { Feedback } from '@/core/ports/feedback';
import type { Learner } from '@/core/ports/identity';
import type { AttemptStore } from '@/core/ports/stores';
import type { Sync } from '@/core/ports/sync';

/**
 * Everything the UI depends on, typed by ports only. The concrete implementations are
 * chosen in src/composition-root.ts; the app never imports them directly.
 */
export type SharedServices = {
  learner: Learner;
  attempts: AttemptStore;
  sync: Sync;
  feedback: Feedback;
  events: EventBus;
  clock: Clock;
  languages: Languages;
};

export type AppServices = SharedServices & LanguageServices;

const ServicesContext = createContext<AppServices | null>(null);

/** Provides the shared services together with one language's. */
export function ServicesProvider({
  shared,
  language,
  children,
}: {
  shared: SharedServices;
  language: LanguageServices;
  children: ReactNode;
}) {
  const services = useMemo(() => ({ ...shared, ...language }), [shared, language]);
  return <ServicesContext value={services}>{children}</ServicesContext>;
}

/** The services for the language in the URL. Only works in screens under /lang/<language>. */
export function useServices(): AppServices {
  const services = useContext(ServicesContext);
  if (!services) {
    throw new Error('useServices must be used inside ServicesProvider');
  }
  return services;
}
