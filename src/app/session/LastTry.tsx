import { CodeEditor } from '@/app/editor/CodeEditor';
import { OUTCOME_LABEL } from '@/app/labels';
import { useServices } from '@/app/services';
import styles from '@/app/session/session.module.css';
import type { RejectedAnswer } from '@/app/session/useDrillSession';

type Props = {
  rejected: RejectedAnswer;
  /** Whether a later try passed, so this one matters less. */
  passed: boolean;
  /** Left out where feedback isn't offered. An empty answer can't be reported either. */
  report?: { sent: boolean; disabled: boolean; onOpen(): void };
};

/** The last answer that was a miss, to compare with the one that's shown, or to report. */
export function LastTry({ rejected, passed, report }: Props) {
  const { content } = useServices();
  const empty = rejected.code.trim() === '';
  return (
    <section
      className={`${styles.lastTry} ${passed ? styles.lastTryPassed : ''}`}
      aria-label={passed ? 'Your earlier try' : 'Your last try'}
    >
      <div className={styles.lastTryBody}>
        <span className={styles.lastTryLabel}>
          {passed ? 'Your earlier try' : 'Your last try'} · {OUTCOME_LABEL[rejected.result.outcome]}
        </span>
        {empty ?
          <span className={styles.lastTryEmpty}>Nothing typed</span>
        : <div className={styles.lastTryCode}>
            <CodeEditor
              key={rejected.code}
              languageId={content.languageId}
              initialCode={rejected.code}
              readOnly
            />
          </div>
        }
      </div>
      {report &&
        !empty &&
        (report.sent ?
          <p
            className={styles.lastTrySent}
            role="status"
          >
            Thank you for reporting your answer.
          </p>
        : <button
            aria-haspopup="dialog"
            disabled={report.disabled}
            onClick={report.onOpen}
          >
            <svg
              aria-hidden="true"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 21V4M5 4.5c4-2.5 8 2.5 14 0v9c-6 2.5-10-2.5-14 0" />
            </svg>
            My answer should have passed
          </button>)}
    </section>
  );
}
