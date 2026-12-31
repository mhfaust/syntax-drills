import { Link } from '@tanstack/react-router';
import styles from '@/app/home/home.module.css';
import { MAX_NEW_SKILLS_PER_DAY } from '@/core/engine/selection';

/** How sessions and reviews are scheduled, in short. How it works has the details. */
export function SessionPlan() {
  return (
    <details className={styles.plan}>
      <summary>How your sessions are planned</summary>
      <div className={styles.planBody}>
        <p>
          Each skill you practice gets its own review date. The better you do, the longer until it
          comes back: from a few hours at first to months once you know it well. Miss one, and it
          comes back sooner.
        </p>
        <p>After a quick warm-up, a session goes in this order:</p>
        <ol>
          <li>
            <strong>Reviews that are due</strong>, most overdue first.
          </li>
          <li>
            <strong>One new skill</strong>, once your reviews are done. You'll start at most{' '}
            {MAX_NEW_SKILLS_PER_DAY} a day, and each unlocks when you know the skills it builds on.
          </li>
          <li>
            <strong>Upcoming reviews</strong>, a little early, if there's time left.
          </li>
        </ol>
        <p>If you miss an exercise, that skill usually comes up again later in the session.</p>
        <p>
          Want to work on something specific? Choose a skill or area under <strong>Focus</strong>{' '}
          when you start a session. It follows the same order within your choice, and counts toward
          your progress as usual.
        </p>
        <p>
          <Link
            to="/how-it-works"
            hash="what-a-session-is-made-of"
          >
            More about sessions
          </Link>
          {' · '}
          <Link
            to="/how-it-works"
            hash="reviews-when-a-skill-comes-back"
          >
            More about reviews
          </Link>
        </p>
      </div>
    </details>
  );
}
