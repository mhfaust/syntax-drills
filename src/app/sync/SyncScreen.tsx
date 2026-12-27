import { Page } from '@/app/page/Page';
import styles from '@/app/sync/sync.module.css';
import { SyncOff } from '@/app/sync/SyncOff';
import { SyncOn } from '@/app/sync/SyncOn';
import { useSync } from '@/app/sync/useSync';

/** Everything about sharing one history between browsers. */
export function SyncScreen() {
  const { status } = useSync();
  return (
    <Page>
      <main className={styles.main}>
        <h1>Sync</h1>
        {status.on ?
          <SyncOn status={status} />
        : <SyncOff deleted={status.deleted} />}
      </main>
    </Page>
  );
}
