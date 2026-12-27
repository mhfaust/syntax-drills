import { Link } from '@tanstack/react-router';
import styles from '@/app/header/header.module.css';
import { LanguagePicker } from '@/app/header/LanguagePicker';
import { useServices } from '@/app/services';

/* Search is ignored so a filtered Skills page still marks Skills as current. */
const SECTION = { includeSearch: false } as const;

/** The header's second row, on a language's screens: which language, and its sections. */
export function LanguageNav() {
  const { content } = useServices();
  const lang = content.languageId;

  return (
    <div className={styles.row}>
      <div className={`${styles.inner} ${styles.languageRow}`}>
        <LanguagePicker />
        <nav
          className={styles.tabs}
          aria-label={content.languageName}
        >
          <Link
            to="/lang/$lang"
            params={{ lang }}
            activeOptions={{ exact: true, includeSearch: false }}
            className={styles.tab}
          >
            Practice
          </Link>
          <Link
            to="/lang/$lang/skills"
            params={{ lang }}
            activeOptions={SECTION}
            className={styles.tab}
          >
            Skills
          </Link>
          <Link
            to="/lang/$lang/progress"
            params={{ lang }}
            activeOptions={SECTION}
            className={styles.tab}
          >
            Progress
          </Link>
          <Link
            to="/lang/$lang/reference"
            params={{ lang }}
            activeOptions={SECTION}
            className={styles.tab}
          >
            Reference
          </Link>
        </nav>
      </div>
    </div>
  );
}
