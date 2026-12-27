import { useEffect, useState, type ReactNode } from 'react';
import { useServices } from '@/app/services';
import type { LearnerHandle } from '@/app/useLearner';

const LONGEST_WAIT_MS = 1000;

/**
 * Gets what was practiced in other browsers before a session picks its exercises, unless that
 * takes too long. Without sync there is nothing to wait for.
 */
export function SyncFirst({ learner, children }: { learner: LearnerHandle; children: ReactNode }) {
  const { sync } = useServices();
  const [ready, setReady] = useState(() => !sync.status().on);
  const { refresh } = learner;

  useEffect(() => {
    if (ready) {
      return;
    }
    let current = true;
    const tooLong = new Promise<void>((resolve) => setTimeout(resolve, LONGEST_WAIT_MS));
    void Promise.race([sync.syncNow(), tooLong])
      .then(refresh)
      .finally(() => {
        if (current) {
          setReady(true);
        }
      });
    return () => {
      current = false;
    };
  }, [ready, refresh, sync]);

  return ready ? children : null;
}
