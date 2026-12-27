import { useEffect } from 'react';
import styles from '@/app/notices/notices.module.css';
import type { SessionError } from '@/app/session/useDrillSession';
import { checkVersion, useOutdated } from '@/app/version';

const TITLE: Record<SessionError['kind'], string> = {
  check: "Your answer couldn't be checked",
  save: "Your answer couldn't be saved",
  load: "The next exercise couldn't be loaded",
};

type Props = {
  error: SessionError;
  onRetry(): void;
};

/** Something in the app failed during a session, through no fault of the learner's. */
export function SessionProblem({ error, onRetry }: Props) {
  const outdated = useOutdated();
  useEffect(() => void checkVersion(), [error]);

  return (
    <section
      className={styles.problem}
      role="alert"
    >
      <strong>{TITLE[error.kind]}</strong>
      <p>
        {outdated ?
          'Syntax Drills has been updated since you opened this page. Reload to get the new version. That starts a new session, but the exercises you finished are saved.'
        : error.kind === 'load' ?
          'Check your connection, then try again.'
        : "This doesn't count as one of your tries, and the time isn't counted either."}
      </p>
      <div className={styles.buttons}>
        {outdated ?
          <button
            className="primary"
            onClick={() => location.reload()}
          >
            Reload
          </button>
        : <button onClick={onRetry}>Try again</button>}
      </div>
      {!outdated && <pre className={styles.detail}>{error.detail}</pre>}
    </section>
  );
}
