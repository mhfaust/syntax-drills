import { useState } from 'react';
import { SyncError } from '@/core/ports/sync';

const MESSAGES: Partial<Record<SyncError['reason'], string>> = {
  unreachable: "Can't reach the sync server. Check your connection and try again.",
  missing: 'There is no synced history for this code.',
  deleted: 'The synced history for this code was deleted. You can start again with a new code.',
};

/** Runs one thing at a time that may fail, and says in plain words why it did. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      const message = e instanceof SyncError ? MESSAGES[e.reason] : undefined;
      setError(message ?? `Something went wrong: ${String(e)}`);
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, setError, run };
}
