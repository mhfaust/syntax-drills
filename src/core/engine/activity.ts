import type { Attempt } from '@/core/model/attempt';
import type { SessionId } from '@/core/model/ids';

/** What was practiced in one language on one day. */
export type DayActivity = { exercises: number; sessions: number };

/**
 * Exercises and sessions per calendar day ('YYYY-MM-DD'). Every attempt counts, warm-ups and
 * placement tests included. Days without practice are left out.
 */
export function activityByDay(
  attempts: readonly Attempt[],
  /** Calendar day of an ISO timestamp, in the learner's time zone. */
  dayOf: (iso: string) => string,
): Map<string, DayActivity> {
  const days = new Map<string, { exercises: number; sessions: Set<SessionId> }>();
  for (const { startedAt, sessionId } of attempts) {
    const day = dayOf(startedAt);
    const totals = days.get(day) ?? { exercises: 0, sessions: new Set() };
    totals.exercises += 1;
    totals.sessions.add(sessionId);
    days.set(day, totals);
  }
  return new Map(
    [...days].map(([day, { exercises, sessions }]) => [
      day,
      { exercises, sessions: sessions.size },
    ]),
  );
}

/** The `count` calendar days up to and including `today`, oldest first. */
export function daysEnding(today: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(`${today}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() - (count - 1 - i));
    return date.toISOString().slice(0, 10);
  });
}
