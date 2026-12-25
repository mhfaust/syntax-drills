import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import styles from '@/app/header/header.module.css';
import { HeaderFrame } from '@/app/header/HeaderFrame';
import { LanguagePicker } from '@/app/header/LanguagePicker';
import { useServices } from '@/app/services';

type Props = {
  /** Extra controls at the end of the nav, such as the history menu on Practice. */
  children?: ReactNode;
};

/* Search is ignored so a filtered Skills page still marks Skills as current. */
const SECTION = { includeSearch: false } as const;

/** The header on a language's screens: the shared one plus the language picker and nav. */
export function AppHeader({ children }: Props) {
  const { content } = useServices();
  const lang = content.languageId;

  return (
    <HeaderFrame>
      <LanguagePicker />
      <nav
        className={styles.nav}
        aria-label="Main"
      >
        <Link
          to="/$lang"
          params={{ lang }}
          activeOptions={{ exact: true, includeSearch: false }}
          className={`button ${styles.navLink}`}
        >
          Practice
        </Link>
        <Link
          to="/$lang/skills"
          params={{ lang }}
          activeOptions={SECTION}
          className={`button ${styles.navLink}`}
        >
          Skills
        </Link>
        <Link
          to="/$lang/progress"
          params={{ lang }}
          activeOptions={SECTION}
          className={`button ${styles.navLink}`}
        >
          Progress
        </Link>
        <Link
          to="/$lang/reference"
          params={{ lang }}
          activeOptions={SECTION}
          className={`button ${styles.navLink}`}
        >
          Reference
        </Link>
        <Link
          to="/$lang/how-it-works"
          params={{ lang }}
          activeOptions={SECTION}
          className={`button ${styles.navLink}`}
        >
          How it works
        </Link>
        {children}
      </nav>
    </HeaderFrame>
  );
}
