import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import type { DocPage } from '@/app/doc-page/docPages';
import styles from '@/app/doc-page/docScreen.module.css';
import { Markdown } from '@/app/reference/Markdown';

type Props = {
  page: DocPage;
  /** A language's header, or the home page's when no language is open. */
  header: ReactNode;
};

/** A page written in docs/, with links to its sections. */
export function DocScreen({ page, header }: Props) {
  return (
    <div className={styles.page}>
      {header}
      <main className={styles.main}>
        <h1>{page.title}</h1>
        <div className={styles.layout}>
          <nav
            className={styles.contents}
            aria-label="On this page"
          >
            <ul>
              {page.sections.map((section) => (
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
            source={page.body}
            className={styles.article}
          />
        </div>
      </main>
    </div>
  );
}
