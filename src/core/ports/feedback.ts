/** Sends messages to the people who make the app. Nothing is sent until the learner says so. */
export interface Feedback {
  /** Returns the reference to quote to have it deleted. Every failure is a FeedbackError. */
  send(message: FeedbackMessage): Promise<string>;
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
  app: {
    /** The version of the app, or 'dev'. */
    commit: string;
    /** Name and main version, such as 'Firefox 146'. */
    browser: string;
  };
};

/** In characters. The server has the same limits. */
export const FEEDBACK_LIMITS = { message: 5000, contact: 200 };

export class FeedbackError extends Error {
  /** `full`: no more is accepted for now, from anyone. */
  readonly reason: 'unreachable' | 'full';

  constructor(reason: 'unreachable' | 'full', detail: string) {
    super(detail);
    this.name = 'FeedbackError';
    this.reason = reason;
  }
}
