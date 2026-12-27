import { useState } from 'react';
import styles from '@/app/sync/sync.module.css';
import { exercises } from '@/app/sync/syncText';
import { useAction } from '@/app/sync/useAction';
import { useSync } from '@/app/sync/useSync';

/** Stopping here, or deleting the server's copy. Neither removes history from any browser. */
export function LeaveSync({ waiting }: { waiting: number }) {
  const { sync } = useSync();
  const [asking, setAsking] = useState<'stop' | 'delete' | null>(null);
  const { busy, error, setError, run } = useAction();

  const ask = (what: typeof asking) => {
    setError(null);
    setAsking(what);
  };
  const cancel = (
    <button
      autoFocus
      disabled={busy}
      onClick={() => ask(null)}
    >
      Cancel
    </button>
  );

  if (asking === 'stop') {
    return (
      <section className={styles.card}>
        <h2>Stop syncing this browser?</h2>
        <p>
          It keeps its history and forgets your sync code. Save the code first if you might want to
          sync again. Other browsers carry on.
        </p>
        {waiting > 0 && (
          <p className={styles.error}>
            {exercises(waiting)} from this browser {waiting === 1 ? "hasn't" : "haven't"} been sent
            to the others yet.
          </p>
        )}
        <div className={styles.buttons}>
          {cancel}
          {waiting > 0 && (
            <button
              disabled={busy}
              onClick={() => void run(() => sync.syncNow())}
            >
              {busy ? 'Working…' : 'Send first'}
            </button>
          )}
          <button
            disabled={busy}
            onClick={() => void run(() => sync.stop())}
          >
            {waiting > 0 ? 'Stop anyway' : 'Stop syncing'}
          </button>
        </div>
      </section>
    );
  }

  if (asking === 'delete') {
    return (
      <section className={styles.card}>
        <h2>Delete the synced history?</h2>
        <p>
          This erases the server's copy and stops sync in every browser. It can't be undone, and the
          code won't work again. Each browser keeps the history it has now.
        </p>
        {error && (
          <p
            className={styles.error}
            role="alert"
          >
            {error}
          </p>
        )}
        <div className={styles.buttons}>
          {cancel}
          <button
            className={styles.danger}
            disabled={busy}
            onClick={() => void run(() => sync.deleteSynced())}
          >
            {busy ? 'Deleting…' : 'Delete synced history'}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className={styles.card}>
      <h2>Leave</h2>
      <p>Your history stays in this browser either way.</p>
      <div className={styles.buttons}>
        <button onClick={() => ask('stop')}>Stop syncing this browser</button>
        <button
          className={styles.danger}
          onClick={() => ask('delete')}
        >
          Delete synced history
        </button>
      </div>
    </section>
  );
}
