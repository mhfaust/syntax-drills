import { z } from 'zod';
import { FeedbackError, type Feedback } from '@/core/ports/feedback';

const TIMEOUT_MS = 30_000;

const sentReply = z.object({ reference: z.string() });

/** Sends feedback to the app's own server (see docs/feedback-design.md). */
export function createFeedback(fetch: typeof globalThis.fetch): Feedback {
  return {
    async send(message) {
      let status: number;
      let json: unknown;
      try {
        const response = await fetch('/api/v1/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(TIMEOUT_MS),
          body: JSON.stringify(message),
        });
        status = response.status;
        json = await response.json();
      } catch (error) {
        throw new FeedbackError('unreachable', String(error));
      }
      const sent = sentReply.safeParse(json);
      if (status !== 200 || !sent.success) {
        throw new FeedbackError(status === 429 ? 'full' : 'unreachable', `Status ${status}`);
      }
      return sent.data.reference;
    },
  };
}
