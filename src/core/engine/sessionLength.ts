/** The practice session lengths a learner can choose, in minutes. */
export const SESSION_MINUTES = [5, 10, 20] as const;
export type SessionMinutes = (typeof SESSION_MINUTES)[number];
export const DEFAULT_SESSION_MINUTES: SessionMinutes = 10;

export const minutesToMs = (minutes: number) => minutes * 60 * 1000;

export function isSessionMinutes(value: unknown): value is SessionMinutes {
  return SESSION_MINUTES.includes(value as SessionMinutes);
}

/**
 * Copy-level warm-ups at the start of a session. A short session keeps one, not zero: the
 * first scored exercise of a cold start would otherwise read as slow, and with several
 * short sessions a day there are many cold starts.
 */
export function warmupsFor(lengthMs: number): number {
  return lengthMs <= minutesToMs(5) ? 1 : 2;
}

/** The learner's local calendar day, as YYYY-MM-DD. */
export function localDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
