import { useEffect, useState, type ReactNode } from 'react';
import styles from '@/app/landing/landing.module.css';

const ROTATE_EVERY_MS = 6000;

const TAGLINES: ReactNode[] = [
  'Know it by heart, not by tab.',
  'You are the fallback model.',
  'For when the autocomplete goes down.',
  <>
    <code>slice</code> or <code>splice</code>? You used to know this.
  </>,
  'Hand-typed, small batch, artisanal syntax.',
  'Runs locally. On you.',
  "Spot me, I'm going in without autocomplete.",
  'Chop wood, carry water, close brackets.',
  'Keep a human in the loop. Keep the human in shape.',
  'Because someone has to review the PR.',
  'Shadowboxing with semicolons.',
  'Do your reps. Then your REPLs.',
  'No pain, no main.',
  'Look, Ma, no docs.',
];

/**
 * A line under the title that changes every few seconds, starting from a random one. It holds still
 * under the pointer, and for anyone who asked their system for less motion.
 */
export function Tagline() {
  const [index, setIndex] = useState(() => Math.floor(Math.random() * TAGLINES.length));
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const timer = setInterval(() => setIndex((i) => (i + 1) % TAGLINES.length), ROTATE_EVERY_MS);
    return () => clearInterval(timer);
  }, [paused]);

  return (
    <p
      className={styles.tagline}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
    >
      {/* The key makes each line a new element, so it fades in. */}
      <span key={index}>{TAGLINES[index]}</span>
    </p>
  );
}
