import { Link } from '@tanstack/react-router';
import { AppHeader } from '@/app/header/AppHeader';
import { HOW_IT_WORKS } from '@/app/how-it-works/howItWorks';
import styles from '@/app/how-it-works/howItWorks.module.css';
import { Markdown } from '@/app/reference/Markdown';
import { useServices } from '@/app/services';

/** How the app teaches, scores and schedules, in plain language. */
export function HowItWorksScreen() {
  const { content } = useServices();

  return (
    <div className={styles.page}>
      <AppHeader />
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
                    to="/$lang/how-it-works"
                    params={{ lang: content.languageId }}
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
            languageId={content.languageId}
            className={styles.article}
          />
        </div>
      </main>
    </div>
  );
}
