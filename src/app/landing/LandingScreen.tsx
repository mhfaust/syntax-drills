import { useEffect, useRef } from 'react';
import { Link } from '@tanstack/react-router';
import { SCAFFOLD_LABEL } from '@/app/labels';
import {
  daysAgo,
  dueHeadline,
  languageToContinue,
  type LanguageCard,
} from '@/app/landing/landingData';
import { LANGUAGE_INTROS } from '@/app/landing/languageIntros';
import styles from '@/app/landing/landing.module.css';
import { Page } from '@/app/page/Page';
import { RecentPractice } from '@/app/landing/RecentPractice';
import { Tagline } from '@/app/landing/Tagline';
import { Tag } from '@/app/ui/Tag';
import type { LanguageSummary } from '@/core/engine/languageSummary';

type Props = {
  cards: LanguageCard[];
  now: Date;
};

/** The app's home page: what it's for, and every language with the learner's progress in it. */
export function LandingScreen({ cards, now }: Props) {
  const current = languageToContinue(cards);
  const continueLink = useRef<HTMLAnchorElement>(null);
  /* So Enter carries on with the last language. */
  useEffect(() => continueLink.current?.focus({ preventScroll: true }), []);

  return (
    <Page>
      <main className={styles.main}>
        <section className={styles.hero}>
          <div className={styles.intro}>
            <span className={styles.eyebrow}>
              {`// ${current ? dueHeadline(cards) : `syntax practice for ${cards.length} languages`}`}
            </span>
            <div className={styles.title}>
              <h1>Syntax Drills</h1>
              <Tagline />
            </div>
            <p className={styles.lede}>
              Short, timed exercises that you type from memory, with no autocomplete. Ten minutes at
              a time, until the syntax stops slowing you down.
            </p>
            {current && (
              <div className={styles.actions}>
                <Link
                  ref={continueLink}
                  to="/lang/$lang"
                  params={{ lang: current.id }}
                  className={`button large ${styles.primary}`}
                >
                  Continue with {current.name} <kbd>↵</kbd>
                </Link>
                <span className={styles.note}>{currentNote(current, now)}</span>
              </div>
            )}
          </div>
          <ul
            id="languages"
            className={styles.languages}
            aria-label="Languages"
          >
            {cards.map((card) => (
              <li key={card.id}>
                <Card card={card} />
              </li>
            ))}
          </ul>
        </section>

        <RecentPractice
          cards={cards}
          now={now}
        />

        <section
          className={styles.why}
          aria-labelledby="why-title"
        >
          <h2 id="why-title">Why practice syntax now?</h2>
          <div>
            <p>
              More and more code is written by machines. Someone still has to read it, question it
              and answer for it when it breaks.
            </p>
            <p>
              That's hard to do while you're stopping to decode the syntax. Writing it from memory
              is how you make it familiar, so your attention is free for what the code actually
              does.
            </p>
            <p>
              Syntax isn't the whole of good judgment about code. It's the part you can practice in
              ten minutes a day.
            </p>
          </div>
        </section>

        <section
          className={styles.how}
          aria-labelledby="how-title"
        >
          <div className={styles.howHead}>
            <h2 id="how-title">You get less help as you improve</h2>
            <Link
              to="/how-it-works"
              className={styles.textLink}
            >
              How it works
            </Link>
          </div>
          <div className={styles.grid}>
            <div className={styles.level}>
              <code>for i, name in enumerate(names):</code>
              <h3>{SCAFFOLD_LABEL.copy}</h3>
              <p>Type code you can see.</p>
            </div>
            <div className={styles.level}>
              <code>
                for <Blank />, name in <Blank />
                (names):
              </code>
              <h3>{SCAFFOLD_LABEL.fill}</h3>
              <p>Complete the blanks.</p>
            </div>
            <div className={styles.level}>
              <code>
                <span
                  className={styles.cursor}
                  aria-hidden="true"
                />
              </code>
              <h3>{SCAFFOLD_LABEL.compose}</h3>
              <p>Start from an empty editor.</p>
            </div>
          </div>
          <p className={styles.howNote}>
            Each skill comes back for review around the time you're likely to forget it. Your
            answers are run and checked in your browser, and your history stays there too.
          </p>
        </section>
      </main>
    </Page>
  );
}

/** One line about a language; the whole card is the link to it. */
function Card({ card: { id, name, summary, lastPracticedAt } }: { card: LanguageCard }) {
  return (
    <Link
      to="/lang/$lang"
      params={{ lang: id }}
      className={styles.card}
    >
      <span className={styles.name}>
        {name} {LANGUAGE_INTROS[id]?.beta && <Tag>Beta</Tag>}
      </span>
      {!summary ?
        <span className={styles.loadError}>Couldn't load. Check your connection.</span>
      : lastPracticedAt ?
        <>
          <Progress summary={summary} />
          <span className={`${styles.count} ${summary.due > 0 ? styles.due : ''}`}>
            {summary.due > 0 ? `${summary.due} due` : 'Nothing due'}
          </span>
        </>
      : <>
          <span className={styles.range}>{LANGUAGE_INTROS[id]?.range}</span>
          <span className={styles.count}>{summary.total} skills</span>
        </>
      }
    </Link>
  );
}

function Progress({
  summary: { mastered, learning, notStarted, total },
}: {
  summary: LanguageSummary;
}) {
  return (
    <span className={styles.bar}>
      {mastered > 0 && (
        <span
          className={styles.barMastered}
          style={{ width: `${(mastered / total) * 100}%` }}
        />
      )}
      <span
        className={styles.barLearning}
        style={{ width: `${(learning / total) * 100}%` }}
      />
      <span className="visually-hidden">
        {mastered} mastered, {learning} learning, {notStarted} to start,
      </span>
    </span>
  );
}

function Blank() {
  return <span className={styles.blank}>___</span>;
}

function currentNote({ summary, lastPracticedAt }: LanguageCard, now: Date): string {
  const practiced = `last practiced ${daysAgo(lastPracticedAt!, now)}`;
  return summary && summary.due > 0 ?
      `${summary.due} ${summary.due === 1 ? 'skill' : 'skills'} due, ${practiced}`
    : practiced[0]!.toUpperCase() + practiced.slice(1);
}
