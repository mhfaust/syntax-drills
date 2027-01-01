import type { Exercise } from '@/core/model/content';
import {
  FEEDBACK_LIMITS,
  type AnswerReport,
  type AppFacts,
  type FeedbackKind,
  type FeedbackMessage,
} from '@/core/ports/feedback';
import type { GradeResult } from '@/core/ports/language';

export const KIND_LABEL: Record<FeedbackKind, string> = {
  problem: "Something's wrong",
  idea: 'An idea',
  module: 'A new language or library',
};

/** The message for what is in the form. */
export function feedbackMessage(
  { kind, message, contact }: { kind: FeedbackKind; message: string; contact: string },
  app: AppFacts,
): FeedbackMessage {
  return {
    kind,
    message: message.trim(),
    ...(contact.trim() && { contact: contact.trim() }),
    app,
  };
}

type ReportInput = {
  exercise: Exercise;
  contentVersion: number;
  rejected: { code: string; result: GradeResult };
  includeCode: boolean;
  message: string;
  contact: string;
};

/** A report of a wrongly rejected answer. Without the code, it also has no grader's message. */
export function answerReport(input: ReportInput, app: AppFacts): AnswerReport {
  const { exercise, contentVersion, rejected, includeCode } = input;
  const { outcome, message: graderMessage } = rejected.result;
  const message = input.message.trim();
  const contact = input.contact.trim();
  if (outcome === 'pass') {
    throw new Error('Only a miss can be reported');
  }
  return {
    kind: 'rejected-answer',
    ...(message && { message }),
    ...(contact && { contact }),
    app,
    exercise: {
      templateId: exercise.templateId,
      seed: exercise.seed,
      scaffold: exercise.scaffold,
      contentVersion,
      outcome,
      ...(includeCode && { code: shorten(rejected.code) }),
      ...(includeCode && graderMessage && { graderMessage: shorten(graderMessage) }),
    },
  };
}

/* Printing in a loop can make the grader's message very long. */
function shorten(text: string): string {
  const { code: max } = FEEDBACK_LIMITS;
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

type Line = { label: string; value: string };

/** Everything in a message, to show before it's sent. A new field there needs a line here. */
export function whatIsSent(sent: FeedbackMessage | AnswerReport): Line[] {
  const { kind, message, contact, app, ...rest } = sent;
  const { commit, browser, ...restOfApp } = app;
  restOfApp satisfies Record<string, never>;
  return [
    { label: 'About', value: kind === 'rejected-answer' ? 'A rejected answer' : KIND_LABEL[kind] },
    ...('exercise' in rest ? exerciseLines(rest.exercise) : []),
    ...(message === undefined ? [] : [{ label: 'Message', value: message }]),
    ...(contact === undefined ? [] : [{ label: 'Contact', value: contact }]),
    { label: 'Browser', value: browser },
    { label: 'App version', value: commit },
  ];
}

function exerciseLines(exercise: AnswerReport['exercise']): Line[] {
  const { templateId, seed, scaffold, contentVersion, outcome, code, graderMessage, ...rest } =
    exercise;
  rest satisfies Record<string, never>;
  return [
    { label: 'Exercise', value: templateId },
    { label: 'Variant', value: String(seed) },
    { label: 'Level', value: scaffold },
    { label: 'Content', value: `version ${contentVersion}` },
    { label: 'Result', value: outcome },
    ...(code === undefined ? [] : [{ label: 'Your code', value: code }]),
    ...(graderMessage === undefined ? [] : [{ label: 'The check said', value: graderMessage }]),
  ];
}
