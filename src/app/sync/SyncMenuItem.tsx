import { Link } from '@tanstack/react-router';
import styles from '@/app/sync/sync.module.css';
import { needsAttention } from '@/app/sync/syncText';
import { useSync, useSyncText } from '@/app/sync/useSync';

/*
 * Sync isn't offered on the hosted site yet (see "Build order" in docs/sync-design.md). There
 * the menu mentions it only in a browser that uses it, which starts at /sync.
 */
const OFFERED = location.hostname === 'localhost';

/** The History menu's link to the Sync page, with the current state. */
export function SyncMenuItem({ onFollow }: { onFollow(): void }) {
  const { status } = useSync();
  const text = useSyncText();
  if (!OFFERED && !status.on && !status.deleted) {
    return null;
  }
  return (
    <Link
      to="/sync"
      className={`button ${styles.menuItem}`}
      onClick={onFollow}
    >
      <span>{status.on ? 'Sync' : 'Sync with other browsers'}</span>
      <span className={needsAttention(status) ? styles.menuProblem : styles.menuStatus}>
        {text}
      </span>
    </Link>
  );
}

/** A dot on the menu's button when syncing can't go on without the learner. */
export function SyncAlert() {
  const { status } = useSync();
  return needsAttention(status) ?
      <span className={styles.alert}>
        <span className="visually-hidden">(sync needs attention)</span>
      </span>
    : null;
}
