import { Link } from '@tanstack/react-router';
import type { DocPage } from '@/app/doc-page/docPages';
import styles from '@/app/doc-page/docScreen.module.css';
import { Page } from '@/app/page/Page';
import { Markdown } from '@/app/reference/Markdown';

/** A page written in docs/, with links to its sections. */
export function DocScreen({ page }: { page: DocPage }) {
  return (
    <Page>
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
    </Page>
  );
}
