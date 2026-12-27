import type { Attempt } from '@/core/model/attempt';
import type { StoredAttempt } from '@/core/model/attemptFormat';
import type { LanguageId, LearnerId } from '@/core/model/ids';

/** The event log. Only appends in normal use; `addMissing` exists for import. */
export interface AttemptStore {
  add(attempt: Attempt): Promise<void>;
  /** All attempts for a learner and language, oldest first. */
  list(learnerId: LearnerId, languageId: LanguageId): Promise<Attempt[]>;
  /**
   * All attempts for a learner across languages, oldest first. Like `list`, it leaves out any
   * made by a newer version of the app, which this one can't replay.
   */
  listAll(learnerId: LearnerId): Promise<Attempt[]>;
  /** Adds the attempts whose ids aren't here yet, and returns how many that was. */
  addMissing(attempts: readonly StoredAttempt[]): Promise<number>;
}
