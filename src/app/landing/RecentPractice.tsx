import { useRef, useState, type KeyboardEvent } from 'react';
import { Link } from '@tanstack/react-router';
import { shortDate } from '@/app/labels';
import { daysAgo, type LanguageCard } from '@/app/landing/landingData';
import styles from '@/app/landing/recentPractice.module.css';
import { Tooltip } from '@/app/progress/chartParts';
import { daysEnding, type DayActivity } from '@/core/engine/activity';
import { localDay } from '@/core/engine/progress';

/** Twelve weeks. Narrow screens show the last five (see the stylesheet). */
const DAYS_SHOWN = 84;
const DAYS_PER_LABEL = 14;

/** Fixed steps, so a day's shade never changes later. */
const LEVELS = [
  { from: 1, label: '1–9', className: styles.low },
  { from: 10, label: '10–24', className: styles.medium },
  { from: 25, label: '25+', className: styles.high },
];

type Props = {
  cards: LanguageCard[];
  now: Date;
};

/** Which languages were practiced when: a row per language, a square per day, ending today. */
export function RecentPractice({ cards, now }: Props) {
  const practiced = cards.filter((c) => c.lastPracticedAt);
  if (practiced.length === 0) {
    return null;
  }
  const days = daysEnding(localDay(now.toISOString()), DAYS_SHOWN);

  return (
    <section
      className={styles.section}
      aria-labelledby="recent-title"
    >
      <h2 id="recent-title">Recent practice</h2>
      <div className={styles.chart}>
        <div
          className={`${styles.row} ${styles.axis}`}
          aria-hidden="true"
        >
          <span className={styles.name} />
          <div className={styles.track}>
            {days.map((day, i) => (
              <span key={day}>{i % DAYS_PER_LABEL === 0 && shortDate(day)}</span>
            ))}
          </div>
          <span className={styles.last}>Last practiced</span>
        </div>
        <ul className={styles.rows}>
          {practiced.map((card) => (
            <LanguageRow
              key={card.id}
              card={card}
              days={days}
              now={now}
            />
          ))}
        </ul>
        <div
          className={styles.legend}
          aria-hidden="true"
        >
          <span>Exercises a day</span>
          <span>
            <i className={styles.day} />
            None
          </span>
          {LEVELS.map(({ label, className }) => (
            <span key={label}>
              <i className={`${styles.day} ${className}`} />
              {label}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

type Shown = { day: string; x: number; width: number };

function LanguageRow({ card, days, now }: { card: LanguageCard; days: string[]; now: Date }) {
  const track = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<Shown | null>(null);
  const active = days.filter((day) => card.activity.has(day));
  /* Tab stops once per row, on its latest day; the arrow keys move between practiced days. */
  const [focusDay, setFocusDay] = useState(active.at(-1));

  function show(day: string, cell: HTMLElement) {
    setShown({
      day,
      x: cell.offsetLeft + cell.offsetWidth / 2,
      width: track.current!.clientWidth,
    });
  }

  function moveFocus(event: KeyboardEvent<HTMLElement>) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) {
      return;
    }
    event.preventDefault();
    const cells = [...track.current!.querySelectorAll<HTMLElement>('[tabindex]')];
    cells[cells.indexOf(event.currentTarget) + step]?.focus();
  }

  return (
    <li className={styles.row}>
      <Link
        to="/lang/$lang"
        params={{ lang: card.id }}
        className={styles.name}
      >
        {card.name}
      </Link>
      <div
        ref={track}
        className={styles.track}
        role="group"
        aria-label={rowLabel(card, active)}
        onPointerLeave={() => setShown(null)}
      >
        {days.map((day) => {
          const activity = card.activity.get(day);
          return activity ?
              <span
                key={day}
                className={`${styles.day} ${levelClass(activity)}`}
                role="img"
                aria-label={`${shortDate(day)}: ${activityLabel(activity)}`}
                tabIndex={day === focusDay ? 0 : -1}
                onKeyDown={moveFocus}
                onFocus={(e) => {
                  setFocusDay(day);
                  show(day, e.currentTarget);
                }}
                onBlur={() => setShown(null)}
                onPointerEnter={(e) => show(day, e.currentTarget)}
              />
            : <span
                key={day}
                className={styles.day}
                onPointerEnter={(e) => show(day, e.currentTarget)}
              />;
        })}
        {shown && (
          <Tooltip
            x={shown.x}
            width={shown.width}
          >
            <div className={styles.tooltipDay}>{shortDate(shown.day)}</div>
            {activityLabel(card.activity.get(shown.day))}
          </Tooltip>
        )}
      </div>
      <span className={styles.last}>
        <span className="visually-hidden">Last practiced </span>
        {daysAgo(card.lastPracticedAt!, now)}
      </span>
    </li>
  );
}

function levelClass({ exercises }: DayActivity): string | undefined {
  return LEVELS.findLast((level) => exercises >= level.from)?.className;
}

/** '12 exercises, 2 sessions' */
function activityLabel(activity: DayActivity | undefined): string {
  return activity ?
      `${plural(activity.exercises, 'exercise')}, ${plural(activity.sessions, 'session')}`
    : 'No practice';
}

function rowLabel({ name, activity }: LanguageCard, active: string[]): string {
  const exercises = active.reduce((sum, day) => sum + activity.get(day)!.exercises, 0);
  return `${name}: ${plural(exercises, 'exercise')} on ${plural(active.length, 'day')} in the last ${DAYS_SHOWN / 7} weeks`;
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}
