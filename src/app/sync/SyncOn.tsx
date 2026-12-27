import { useState } from 'react';
import { LeaveSync } from '@/app/sync/LeaveSync';
import styles from '@/app/sync/sync.module.css';
import { SyncCode } from '@/app/sync/SyncCode';
import { exercises } from '@/app/sync/syncText';
import { useAction } from '@/app/sync/useAction';
import { useSync, useSyncText } from '@/app/sync/useSync';
import type { SyncStatus } from '@/core/ports/sync';

type On = Extract<SyncStatus, { on: true }>;

/** Sync is on: how it's going, the code for another browser, and ways to leave. */
export function SyncOn({ status }: { status: On }) {
  const { sync } = useSync();
  const text = useSyncText();
  const [code, setCode] = useState<string | null>(null);

  return (
    <>
      <section className={styles.status}>
        <div>
          <p
            className={styles.statusText}
            role="status"
          >
            {text}
          </p>
          {status.problem === 'unreachable' && (
            <p className={styles.hint}>
              {status.waiting > 0 && `${exercises(status.waiting)} waiting to send. `}
              You can keep practicing. It tries again by itself.
            </p>
          )}
        </div>
        <button
          disabled={status.busy}
          onClick={() => void sync.syncNow()}
        >
          Sync now
        </button>
      </section>

      <Problem status={status} />

      <section className={styles.card}>
        <h2>Add another browser</h2>
        <p>
          Open Syntax Drills there, choose Sync in the History menu, then I have a sync code. Enter
          this browser's code.
        </p>
        {code ?
          <SyncCode code={code} />
        : null}
        <button onClick={() => void (code ? setCode(null) : sync.currentCode().then(setCode))}>
          {code ? 'Hide my sync code' : 'Show my sync code'}
        </button>
      </section>

      <LeaveSync waiting={status.waiting} />
    </>
  );
}

/** What only the learner can solve. */
function Problem({ status }: { status: On }) {
  const { sync } = useSync();
  const { busy, error, run } = useAction();
  switch (status.problem) {
    case 'missing':
      return (
        <div className={styles.problem}>
          <strong>The server doesn't have your synced history anymore</strong>
          <p>
            The history in this browser is safe. You can upload it again, or stop syncing below.
          </p>
          {error && (
            <p
              className={styles.error}
              role="alert"
            >
              {error}
            </p>
          )}
          <button
            disabled={busy}
            onClick={() => void run(() => sync.uploadAgain())}
          >
            {busy ? 'Uploading…' : 'Upload it again'}
          </button>
        </div>
      );
    case 'full':
      return (
        <div className={styles.problem}>
          <strong>The synced history is full</strong>
          <p>
            {exercises(status.waiting)} can't be sent, so they stay in this browser only. It still
            receives what other browsers sent.
          </p>
        </div>
      );
    case 'outdated':
      return (
        <div className={styles.problem}>
          <strong>This page is out of date</strong>
          <p>Another browser uses a newer version of Syntax Drills. Reload to keep syncing.</p>
          <button onClick={() => location.reload()}>Reload</button>
        </div>
      );
    default:
      return null;
  }
}
