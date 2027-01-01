import { useState } from 'react';
import { useRouteContext } from '@tanstack/react-router';
import { browserName } from '@/app/feedback/browserName';
import {
  FeedbackError,
  type AnswerReport,
  type AppFacts,
  type FeedbackMessage,
} from '@/core/ports/feedback';

export function appFacts(): AppFacts {
  return { commit: import.meta.env.VITE_COMMIT, browser: browserName(navigator.userAgent) };
}

/** Sends one message at a time, and says why it failed. */
export function useSendFeedback(onSent: (reference: string) => void) {
  const { feedback } = useRouteContext({ from: '__root__' }).services;
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<FeedbackError['reason'] | null>(null);

  async function send(message: FeedbackMessage | AnswerReport) {
    setBusy(true);
    setProblem(null);
    try {
      onSent(await feedback.send(message));
    } catch (error) {
      setProblem(error instanceof FeedbackError ? error.reason : 'unreachable');
    } finally {
      setBusy(false);
    }
  }

  return { busy, problem, send };
}
