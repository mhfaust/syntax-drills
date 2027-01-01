import type { FeedbackKind, FeedbackMessage } from '@/core/ports/feedback';

export const KIND_LABEL: Record<FeedbackKind, string> = {
  problem: "Something's wrong",
  idea: 'An idea',
  module: 'A new language or library',
};

/** The message for what is in the form. */
export function feedbackMessage(
  { kind, message, contact }: { kind: FeedbackKind; message: string; contact: string },
  app: FeedbackMessage['app'],
): FeedbackMessage {
  return {
    kind,
    message: message.trim(),
    ...(contact.trim() && { contact: contact.trim() }),
    app,
  };
}

/** Everything in a message, to show before it's sent. Adding a field there adds a line here. */
export function whatIsSent({ kind, message, contact, app, ...rest }: FeedbackMessage) {
  rest satisfies Record<string, never>;
  const { commit, browser, ...restOfApp } = app;
  restOfApp satisfies Record<string, never>;
  return [
    { label: 'About', value: KIND_LABEL[kind] },
    { label: 'Message', value: message },
    ...(contact === undefined ? [] : [{ label: 'Contact', value: contact }]),
    { label: 'Browser', value: browser },
    { label: 'App version', value: commit },
  ];
}
