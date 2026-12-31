import { useState } from 'react';
import { AddBrowser } from '@/app/sync/AddBrowser';
import { LeaveSync } from '@/app/sync/LeaveSync';
import { useOpenedLink } from '@/app/sync/openedLink';
import styles from '@/app/sync/sync.module.css';
import { exercises } from '@/app/sync/syncText';
import { useAction } from '@/app/sync/useAction';
import { useSync, useSyncText } from '@/app/sync/useSync';
import type { Sync, SyncStatus } from '@/core/ports/sync';

type On = Extract<SyncStatus, { on: true }>;

type LinkNotice = 'same' | 'other' | 'damaged';

const LINK_NOTICES: Record<LinkNotice, { title: string; text: string }> = {
  same: {
    title: 'This browser already syncs with this link',
    text: "There's nothing more to do here.",
  },
  other: {
    title: 'This link is for a different synced history',
    text: 'Nothing has changed here. To use it, stop syncing this browser below, then open the link again.',
  },
  damaged: {
    title: 'This link is damaged',
    text: 'Nothing has changed here, and this browser still syncs.',
  },
};

/** A link never changes a browser that already syncs. This says what it was for. */
async function checkLink(sync: Sync, link: string): Promise<LinkNotice> {
  const code = sync.readCode(link);
  if (!code) {
    return 'damaged';
  }
  return code === (await sync.currentCode()) ? 'same' : 'other';
}

/** Sync is on: how it's going, the code for another browser, and ways to leave. */
export function SyncOn({ status }: { status: On }) {
  const { sync } = useSync();
  const text = useSyncText();
  const [notice, setNotice] = useState<LinkNotice | null>(null);
  useOpenedLink((link) => void checkLink(sync, link).then(setNotice));

  return (
    <>
      {notice && (
        <div
          className={styles.problem}
          role="status"
        >
          <strong>{LINK_NOTICES[notice].title}</strong>
          <p>{LINK_NOTICES[notice].text}</p>
          <button onClick={() => setNotice(null)}>Got it</button>
        </div>
      )}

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

      <AddBrowser />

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
