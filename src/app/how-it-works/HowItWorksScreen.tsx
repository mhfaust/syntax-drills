import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { HOW_IT_WORKS } from '@/app/how-it-works/howItWorks';
import styles from '@/app/how-it-works/howItWorks.module.css';
import { Markdown } from '@/app/reference/Markdown';

type Props = {
  /** A language's header, or the home page's when no language is open. */
  header: ReactNode;
};

/** How the app teaches, scores and schedules, in plain language. The same for every language. */
export function HowItWorksScreen({ header }: Props) {
  return (
    <div className={styles.page}>
      {header}
      <main className={styles.main}>
        <h1>{HOW_IT_WORKS.title}</h1>
        <div className={styles.layout}>
          <nav
            className={styles.contents}
            aria-label="On this page"
          >
            <ul>
              {HOW_IT_WORKS.sections.map((section) => (
                <li key={section.id}>
                  <Link
                    to="."
                    hash={section.id}
                    activeOptions={{ includeHash: true }}
                    replace
                  >
                    {section.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <Markdown
            source={HOW_IT_WORKS.body}
            className={styles.article}
          />
        </div>
      </main>
    </div>
  );
}
