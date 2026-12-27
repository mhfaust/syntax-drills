import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Performance } from '@/core/engine/fluency';
import type { LearnerState, SkillChange } from '@/core/engine/learnerState';
import type { Attempt } from '@/core/model/attempt';
import { useServices } from '@/app/services';
import { useInSession } from '@/app/useInSession';

export type RecordResult = { performance: Performance; changes: SkillChange[]; cps: number };

export type LearnerHandle = {
  /** null while the attempt log loads. */
  state: LearnerState | null;
  /** Bumps on every change, since the engine updates `state` in place. */
  version: number;
  record(attempt: Attempt): Promise<RecordResult>;
  /** Replaces in-memory state from the store, e.g. after an import. */
  reload(): Promise<void>;
  /** The same, but only if attempts have arrived from other browsers since. */
  refresh(): Promise<void>;
};

/** Loads the attempt log, replays it into learner state, and records new attempts. */
export function useLearner(): LearnerHandle {
  const { attempts, engine, events, learner, content, sync } = useServices();
  const inSession = useInSession();
  const stateRef = useRef<LearnerState | null>(null);
  const recorded = useRef(0);
  const stale = useRef(false);
  const [version, setVersion] = useState(0);

  const reload = useCallback(async () => {
    stale.current = false;
    let log;
    let before;
    /* Again if something was recorded meanwhile, since the log might not have it. */
    do {
      before = recorded.current;
      log = await attempts.list(learner.id, content.languageId);
    } while (recorded.current !== before);
    stateRef.current = engine.replay(log);
    setVersion((v) => v + 1);
  }, [attempts, engine, learner.id, content.languageId]);

  const refresh = useCallback(async () => {
    if (stale.current) {
      await reload();
    }
  }, [reload]);

  useEffect(() => {
    void reload();
  }, [reload]);

  /* What arrives during a session waits until it's over, so what is being practiced stays put. */
  useEffect(() => {
    if (!inSession) {
      void refresh();
    }
    return sync.onReceived(() => {
      stale.current = true;
      if (!inSession) {
        void refresh();
      }
    });
  }, [inSession, refresh, sync]);

  const record = useCallback(
    async (attempt: Attempt): Promise<RecordResult> => {
      if (!stateRef.current) {
        throw new Error('Learner state is not loaded yet');
      }
      await attempts.add(attempt);
      recorded.current++;
      const state = stateRef.current;
      const cps = state.cps;
      const { performance, changes } = engine.apply(state, attempt);
      events.emit({ type: 'attempt.recorded', attempt, performance });
      for (const change of changes) {
        events.emit({ type: 'skill.changed', change, at: attempt.startedAt });
      }
      setVersion((v) => v + 1);
      return { performance, changes, cps };
    },
    [attempts, engine, events],
  );

  return { state: stateRef.current, version, record, reload, refresh };
}

const LearnerContext = createContext<LearnerHandle | null>(null);

/**
 * Loads the learner's state for the current language and renders children once it's ready.
 * Key it by language: each language replays its own attempts, and a remount means one
 * language's state is never shown under, or recorded into, another.
 */
export function LearnerProvider({ children }: { children: ReactNode }) {
  const learner = useLearner();
  if (!learner.state) {
    return null;
  }
  return <LearnerContext value={learner}>{children}</LearnerContext>;
}

export function useLearnerHandle(): LearnerHandle {
  const learner = useContext(LearnerContext);
  if (!learner) {
    throw new Error('useLearnerHandle must be used inside LearnerProvider');
  }
  return learner;
}

/** The same, or null on pages outside a language. */
export function useOptionalLearnerHandle(): LearnerHandle | null {
  return useContext(LearnerContext);
}
