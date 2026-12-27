import { useEffect } from 'react';
import styles from '@/app/notices/notices.module.css';
import { checkVersion, useOutdated } from '@/app/version';

/** Shown in place of a page that couldn't be loaded. */
export function LoadError({ error }: { error: unknown }) {
  const outdated = useOutdated();
  useEffect(() => void checkVersion(), []);

  return (
    <main className={`not-found ${styles.loadError}`}>
      <h1>{outdated ? 'This page is out of date' : "This page couldn't be loaded"}</h1>
      <p>
        {outdated ?
          'Syntax Drills has been updated since you opened it. Reload to get the new version.'
        : 'Check your connection, then reload the page.'}{' '}
        Your history is safe.
      </p>
      <button
        className="primary"
        onClick={() => location.reload()}
      >
        Reload
      </button>
      {!outdated && <pre className={styles.detail}>{String(error)}</pre>}
    </main>
  );
}
