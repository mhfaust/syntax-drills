import type { Scaffold } from '@/core/model/content';
import type { TemplateId } from '@/core/model/ids';
import type { GradeOutcome } from '@/core/ports/language';

/** Sends messages to the people who make the app. Nothing is sent until the learner says so. */
export interface Feedback {
  /** Returns the reference to quote to have it deleted. Every failure is a FeedbackError. */
  send(message: FeedbackMessage | AnswerReport): Promise<string>;
}

export type FeedbackKind = 'problem' | 'idea' | 'module';

/**
 * All that is sent. It says nothing about who sent it or their history, unless they write it. The
 * server refuses any other field (see server/feedbackApi.ts).
 */
export type FeedbackMessage = {
  kind: FeedbackKind;
  message: string;
  contact?: string;
  app: AppFacts;
};

/** Says that an answer was wrongly rejected. Like FeedbackMessage, it's all that is sent. */
export type AnswerReport = {
  kind: 'rejected-answer';
  message?: string;
  contact?: string;
  app: AppFacts;
  exercise: ReportedExercise;
};

export type AppFacts = {
  /** The version of the app, or 'dev'. */
  commit: string;
  /** Name and main version, such as 'Firefox 146'. */
  browser: string;
};

/** What it takes to make the exercise again, and how the answer was graded. */
export type ReportedExercise = {
  templateId: TemplateId;
  seed: number;
  scaffold: Scaffold;
  contentVersion: number;
  outcome: Exclude<GradeOutcome, 'pass'>;
  /** Left out if the learner doesn't want to include it. */
  code?: string;
  /** Can quote the code, so it's only there if the code is. */
  graderMessage?: string;
};

/** In characters. The server has the same limits. */
export const FEEDBACK_LIMITS = { message: 5000, contact: 200, code: 10_000 };

export class FeedbackError extends Error {
  /** `full`: no more is accepted for now, from anyone. */
  readonly reason: 'unreachable' | 'full';

  constructor(reason: 'unreachable' | 'full', detail: string) {
    super(detail);
    this.name = 'FeedbackError';
    this.reason = reason;
  }
}
