import { useRef } from 'react';
import { Link, useRouteContext, useRouter } from '@tanstack/react-router';
import styles from '@/app/header/header.module.css';
import { useOptionalLearnerHandle } from '@/app/useLearner';
import type { Attempt } from '@/core/model/attempt';

const EXPORT_FORMAT = 'syntax-drills/attempts';

type Props = {
  /** Called with the result of an import. */
  onNotice(notice: string): void;
};

/**
 * Backs up and restores the history of every language, so it's on every page. On narrow screens
 * it's called Menu, and holds the app's other links too.
 */
export function HistoryMenu({ onNotice }: Props) {
  const { attempts, learner: who, clock } = useRouteContext({ from: '__root__' }).services;
  const learner = useOptionalLearnerHandle();
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  async function exportLog() {
    const log = await attempts.listAll(who.id);
    const blob = new Blob(
      [JSON.stringify({ format: EXPORT_FORMAT, version: 1, attempts: log }, null, 2)],
      {
        type: 'application/json',
      },
    );
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `syntax-drills-${clock.now().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  async function importLog(file: File) {
    try {
      const data = JSON.parse(await file.text()) as { format?: string; attempts?: Attempt[] };
      if (data.format !== EXPORT_FORMAT || !Array.isArray(data.attempts)) {
        throw new Error('not an export file');
      }
      /* Imported attempts belong to whoever is practicing here now. */
      await attempts.putMany(data.attempts.map((a) => ({ ...a, learnerId: who.id })));
      /* The open language's state, and what routes loaded, such as the home page's counts. */
      await learner?.reload();
      await router.invalidate();
      onNotice(`Imported ${data.attempts.length} attempts.`);
    } catch (error) {
      onNotice(`Import failed: ${String(error)}`);
    }
  }

  return (
    <>
      <button
        className={styles.menuButton}
        popoverTarget="history-menu"
      >
        <span className={styles.wideOnly}>History</span>
        <span className={styles.narrowOnly}>Menu</span>
        <svg
          aria-hidden="true"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <div
        ref={menu}
        id="history-menu"
        className={styles.menu}
        popover="auto"
      >
        <Link
          to="/how-it-works"
          className={`button ${styles.narrowOnly}`}
          onClick={() => menu.current?.hidePopover()}
        >
          How it works
        </Link>
        <button
          onClick={() => {
            menu.current?.hidePopover();
            void exportLog();
          }}
        >
          Export history
        </button>
        <button
          onClick={() => {
            menu.current?.hidePopover();
            fileInput.current?.click();
          }}
        >
          Import history
        </button>
      </div>
      <input
        ref={fileInput}
        type="file"
        accept="application/json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void importLog(file);
          }
          e.target.value = '';
        }}
      />
    </>
  );
}
