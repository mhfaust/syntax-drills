import { createClient } from '@libsql/client';
import { expect, it, vi } from 'vitest';
import { createFeedback } from '@/adapters/feedback/createFeedback';
import { FEEDBACK_LIMITS, FeedbackError, type FeedbackMessage } from '@/core/ports/feedback';
import { createFeedbackApi, LIMITS } from '../../../server/feedbackApi.ts';
import { createFeedbackStore } from '../../../server/feedbackStore.ts';

const message: FeedbackMessage = {
  kind: 'module',
  message: 'Add Go',
  contact: 'a@b.example',
  app: { commit: 'dev', browser: 'Firefox 146' },
};

it('sends what the real server accepts', async () => {
  const store = await createFeedbackStore(createClient({ url: ':memory:' }));
  const api = createFeedbackApi({ store, isAppHost: () => true });
  const feedback = createFeedback((path, init) =>
    api(new Request(new URL(String(path), 'http://localhost'), init)),
  );
  const reference = await feedback.send(message);
  const { contact: _, ...withoutContact } = message;
  await feedback.send(withoutContact);
  await feedback.send({
    kind: 'rejected-answer',
    app: message.app,
    exercise: {
      templateId: 'python/filter',
      seed: 2 ** 31 - 1,
      scaffold: 'compose',
      contentVersion: 1,
      outcome: 'fail',
      code: 'x',
      graderMessage: 'y',
    },
  });
  expect(await store.open()).toHaveLength(3);
  expect(await store.find(reference)).toMatchObject({ message: 'Add Go', contact: 'a@b.example' });
});

it('has the server’s limits', () => {
  expect(FEEDBACK_LIMITS).toEqual({
    message: LIMITS.messageChars,
    contact: LIMITS.contactChars,
    code: LIMITS.codeChars,
  });
});

it.each<[string, () => Promise<Response>, FeedbackError['reason']]>([
  ['offline', () => Promise.reject(new TypeError('offline')), 'unreachable'],
  ['not set up', async () => Response.json({ error: {} }, { status: 503 }), 'unreachable'],
  ['a page instead of a reply', async () => new Response('<html>'), 'unreachable'],
  ['a reply without a reference', async () => Response.json({}), 'unreachable'],
  ['full', async () => Response.json({ error: {} }, { status: 429 }), 'full'],
])('says why it failed: %s', async (_, respond, reason) => {
  const sending = createFeedback(vi.fn(respond)).send(message);
  await expect(sending).rejects.toBeInstanceOf(FeedbackError);
  await expect(sending).rejects.toMatchObject({ reason });
});
