import { z } from 'zod';
import type { Attempt } from '@/core/model/attempt';
import { SCAFFOLDS } from '@/core/model/content';

/*
 * Attempts are never rewritten, so an app can meet ones made by an older or a newer version of
 * itself, in an export file or from sync. Adding an optional field doesn't change the format's
 * version. Removing a field or changing its meaning does, and then `readAttempt` has to upgrade
 * the old ones.
 */
export const ATTEMPT_VERSION = 1;

/* Loose, so a field this version doesn't know is kept. */
const attemptSchema = z.looseObject({
  /* No version means 1. */
  v: z.literal(ATTEMPT_VERSION).optional(),
  id: z.string().min(1),
  learnerId: z.string(),
  languageId: z.string(),
  sessionId: z.string(),
  mode: z.enum(['warmup', 'practice', 'placement']),
  contentVersion: z.number(),
  templateId: z.string(),
  seed: z.number(),
  scaffold: z.enum(SCAFFOLDS),
  skillIds: z.array(z.string()),
  targetChars: z.number(),
  startedAt: z.iso.datetime(),
  firstKeyMs: z.number().nullable(),
  totalMs: z.number(),
  longestPauseMs: z.number(),
  keystrokes: z.number(),
  backspaces: z.number(),
  submissions: z.number(),
  revealed: z.boolean(),
  passed: z.boolean(),
  errorClasses: z.array(z.string()),
  idiomFlags: z.array(z.string()),
  finalCode: z.string(),
});

const newerSchema = z.looseObject({
  v: z.int().gt(ATTEMPT_VERSION),
  id: z.string().min(1),
});

/** An attempt made by a newer version of the app. All this version can do is keep it. */
export type NewerAttempt = { v: number; id: string; learnerId: string };
export type StoredAttempt = Attempt | NewerAttempt;

/** Checks an attempt from outside this browser. Returns null if it isn't one. */
export function readAttempt(raw: unknown, learnerId: string): StoredAttempt | null {
  /* It belongs to whoever is practicing here now. */
  const owned = typeof raw === 'object' && raw !== null ? { ...raw, learnerId } : raw;
  const parsed = attemptSchema.safeParse(owned);
  if (parsed.success) {
    return parsed.data;
  }
  return newerSchema.safeParse(owned).success ? (owned as NewerAttempt) : null;
}

export function isReadable(attempt: StoredAttempt): attempt is Attempt {
  return (attempt.v ?? 1) <= ATTEMPT_VERSION;
}
