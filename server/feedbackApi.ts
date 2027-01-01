import { z } from 'zod';
import { newReference } from './feedbackReference.ts';
import type { FeedbackStore } from './feedbackStore.ts';
import { ApiError, json, readJson, withErrors, type Api } from './http.ts';

/* The feedback API (see docs/feedback-design.md). Unlike sync's, the server can read what it gets. */
export const LIMITS = {
  /** Room for every field at its longest, in any alphabet. */
  requestBytes: 128 * 1024,
  messageChars: 5000,
  contactChars: 200,
  codeChars: 10_000,
  perDay: 200,
  total: 10_000,
};

type Options = {
  store: FeedbackStore;
  /** Whether a request came to the app's own address, and not the one that runs Java. */
  isAppHost(hostname: string): boolean;
  now?: () => Date;
  limits?: Partial<Pick<typeof LIMITS, 'perDay' | 'total'>>;
};

/*
 * Strict everywhere: a field that isn't listed is refused, so nothing that says who someone is
 * can be added to the app's messages without changing this too.
 */
const app = z.strictObject({
  commit: z.string().regex(/^(dev|[0-9a-f]{7,40})$/),
  browser: z.string().max(60),
});

const exercise = z
  .strictObject({
    templateId: z.string().min(1).max(200),
    seed: z.int().min(0),
    scaffold: z.enum(['copy', 'fill', 'compose']),
    contentVersion: z.int().min(0),
    outcome: z.enum(['fail', 'syntax-error', 'compile-error', 'runtime-error', 'timeout']),
    code: z.string().max(LIMITS.codeChars).optional(),
    graderMessage: z.string().max(LIMITS.codeChars).optional(),
  })
  /* The grader's message can quote the code, so it's only sent along with it. */
  .refine((e) => e.code !== undefined || e.graderMessage === undefined);

const message = z.string().trim().max(LIMITS.messageChars);
const contact = z.string().trim().max(LIMITS.contactChars).optional();

const body = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.enum(['problem', 'idea', 'module']),
    message: message.min(1),
    contact,
    app,
  }),
  z.strictObject({
    kind: z.literal('rejected-answer'),
    message: message.optional(),
    contact,
    app,
    exercise,
  }),
]);

export function createFeedbackApi(options: Options): Api {
  return withErrors('Feedback API', (request) => route(request, options));
}

async function route(request: Request, options: Options): Promise<Response> {
  const { store, isAppHost, now = () => new Date() } = options;
  const url = new URL(request.url);
  if (!isAppHost(url.hostname)) {
    throw new ApiError(403, 'wrong_address', "Feedback isn't available at this address.");
  }
  if (`${request.method} ${url.pathname}` !== 'POST /api/v1/feedback') {
    throw new ApiError(404, 'not_found', 'There is nothing here.');
  }
  /* Browsers ask before sending this type to another site, so no other page can send feedback. */
  if (!/^application\/json\s*(;|$)/i.test(request.headers.get('Content-Type') ?? '')) {
    throw new ApiError(415, 'invalid', 'Expected JSON.');
  }

  const parsed = body.safeParse(await readJson(request, LIMITS.requestBytes));
  if (!parsed.success) {
    throw parsed.error.issues.some(({ code }) => code === 'too_big') ?
        new ApiError(413, 'too_large', 'That is too long to send.')
      : new ApiError(400, 'invalid', "This isn't a message the app can send.");
  }

  const { kind, message, contact, ...details } = parsed.data;
  const reference = newReference();
  const added = await store.add(
    {
      reference,
      kind,
      message: message ?? '',
      contact: contact || null,
      details: JSON.stringify(details),
    },
    now().toISOString().slice(0, 10),
    { ...LIMITS, ...options.limits },
  );
  if (!added) {
    throw new ApiError(429, 'full', 'There is no room for more feedback right now.');
  }
  return json(200, { reference });
}
