import { useEffect, useRef } from 'react';
import { Link } from '@tanstack/react-router';
import { CodeEditor } from '@/app/editor/CodeEditor';
import { HeaderFrame } from '@/app/header/HeaderFrame';
import { SCAFFOLD_LABEL } from '@/app/labels';
import {
  daysAgo,
  dueHeadline,
  languageToContinue,
  type LanguageCard,
} from '@/app/landing/landingData';
import { LANGUAGE_INTROS } from '@/app/landing/languageIntros';
import styles from '@/app/landing/landing.module.css';
import { RecentPractice } from '@/app/landing/RecentPractice';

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
    <div className={styles.page}>
      <HeaderFrame />
      <main className={styles.main}>
        <section className={styles.hero}>
          <span className={styles.eyebrow}>
            {`// ${current ? dueHeadline(cards) : `syntax practice for ${nameList(cards)}`}`}
          </span>
          <h1>
            AI can write the code.
            <br />
            You still have to know what it says.
          </h1>
          <p className={styles.lede}>
            Short, timed exercises that you type from memory, with no autocomplete. Ten minutes at a
            time, until the syntax stops slowing you down.
          </p>
          <div className={styles.actions}>
            {current ?
              <>
                <Link
                  ref={continueLink}
                  to="/$lang"
                  params={{ lang: current.id }}
                  className={`button large ${styles.primary}`}
                >
                  Continue with {current.name} <kbd>↵</kbd>
                </Link>
                <span className={styles.note}>{currentNote(current, now)}</span>
              </>
            : <Link
                to="/"
                hash="languages"
                className={`button large ${styles.primary}`}
              >
                Choose a language
              </Link>
            }
          </div>
        </section>

        <section
          id="languages"
          className={styles.languages}
          aria-labelledby="languages-title"
        >
          <h2 id="languages-title">Languages</h2>
          <div className={styles.grid}>
            {cards.map((card) => (
              <Card
                key={card.id}
                card={card}
              />
            ))}
          </div>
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
          <Link
            to="/privacy"
            className={styles.textLink}
          >
            Privacy and security
          </Link>
        </section>
      </main>
    </div>
  );
}

function Card({ card: { id, name, summary, lastPracticedAt } }: { card: LanguageCard }) {
  const intro = LANGUAGE_INTROS[id];
  const started = lastPracticedAt !== null;
  return (
    <article className={styles.card}>
      <div className={styles.cardHead}>
        <h3>{name}</h3>
        {started && summary && (
          <span className={summary.due > 0 ? styles.due : styles.notDue}>
            {summary.due > 0 ? `${summary.due} due now` : 'Nothing due'}
          </span>
        )}
      </div>
      {intro && (
        <div className={styles.snippet}>
          <CodeEditor
            languageId={id}
            initialCode={intro.snippet}
            readOnly
          />
        </div>
      )}
      <div className={styles.status}>
        {!summary ?
          <span>Couldn't load the skills. Check your connection.</span>
        : started ?
          <>
            <div
              className={styles.bar}
              aria-hidden="true"
            >
              <span
                className={styles.barMastered}
                style={{ width: `${(summary.mastered / summary.total) * 100}%` }}
              />
              <span
                className={styles.barLearning}
                style={{ width: `${(summary.learning / summary.total) * 100}%` }}
              />
            </div>
            <div className={styles.counts}>
              <span>
                <b className={styles.mastered}>{summary.mastered}</b> mastered
              </span>
              <span>
                <b className={styles.learning}>{summary.learning}</b> learning
              </span>
              <span>{summary.notStarted} to start</span>
            </div>
          </>
        : <span>
            {summary.total} skills{intro && `, ${intro.range}`}
          </span>
        }
      </div>
      <Link
        to="/$lang"
        params={{ lang: id }}
        className="button"
      >
        {started ? 'Practice' : 'Start'} {name}
      </Link>
    </article>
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

/** 'Python, Java and SQL' */
function nameList(cards: LanguageCard[]): string {
  return new Intl.ListFormat('en-GB', { type: 'conjunction' }).format(cards.map((c) => c.name));
}
