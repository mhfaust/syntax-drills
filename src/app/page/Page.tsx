import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { AppHeader } from '@/app/header/AppHeader';
import { FEEDBACK_OFFERED } from '@/app/feedback/offered';
import { LanguageNav } from '@/app/header/LanguageNav';
import styles from '@/app/page/page.module.css';

type Props = {
  children: ReactNode;
  /** The header's second row, on pages that belong to a part of the app. */
  nav?: ReactNode;
};

/** The header and footer around every screen except a session and its summary. */
export function Page({ children, nav }: Props) {
  return (
    <div className={styles.page}>
      <AppHeader>{nav}</AppHeader>
      <div className={styles.content}>{children}</div>
      <footer className={styles.footer}>
        <div>
          <Link to="/privacy">Privacy and security</Link>
          {FEEDBACK_OFFERED && <Link to="/feedback">Send feedback</Link>}
        </div>
      </footer>
    </div>
  );
}

/** A page of the language in the URL. */
export function LanguagePage({ children }: { children: ReactNode }) {
  return <Page nav={<LanguageNav />}>{children}</Page>;
}
