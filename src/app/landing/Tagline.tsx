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
  "It's on the tip of your tab key.",
  'Runs locally. On you.',
  <>
    It's <code>elif</code>. It was always <code>elif</code>.
  </>,
  "Spot me, I'm going in without autocomplete.",
  'Zero-shot, no hints.',
  'Chop wood, carry water, close brackets.',
  <>
    Was it <code>length</code>, <code>length()</code>, <code>size()</code> or <code>len()</code>?
  </>,
  'Keep a human in the loop. Keep the human in shape.',
  'Your semicolons miss you;',
  "You've accepted 10,000 suggestions. Write one.",
  'Because someone has to review the PR.',
  <>
    <code>fi</code>. <code>esac</code>. We don't make the rules.
  </>,
  'Shadowboxing with semicolons.',
  'Now with 100% less autocomplete.',
  'Do your reps. Then your REPLs.',
  'Look away from the sidebar.',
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
