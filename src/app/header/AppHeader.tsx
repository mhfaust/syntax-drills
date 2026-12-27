import { useState, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import styles from '@/app/header/header.module.css';
import { HistoryMenu } from '@/app/header/HistoryMenu';
import { ThemeButton } from '@/app/header/ThemeButton';

type Props = {
  /** A second row for the part of the app this page is in, such as a language's nav. */
  children?: ReactNode;
};

/** The header every page has. Its first row is only for what belongs to the whole app. */
export function AppHeader({ children }: Props) {
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <header>
      <div className={styles.row}>
        <div className={styles.inner}>
          <Link
            to="/"
            className={`button ${styles.brand}`}
          >
            <span
              className={styles.mark}
              aria-hidden="true"
            >
              &gt;_
            </span>
            syntax-drills
          </Link>
          <nav
            className={styles.appNav}
            aria-label="App"
          >
            <Link
              to="/how-it-works"
              className={`button ${styles.appLink} ${styles.wideOnly}`}
            >
              How it works
            </Link>
            <HistoryMenu onNotice={setNotice} />
          </nav>
          <ThemeButton />
        </div>
      </div>
      {children}
      {notice && (
        <div className={styles.inner}>
          <p
            className={styles.notice}
            role="status"
          >
            {notice}
          </p>
        </div>
      )}
    </header>
  );
}
