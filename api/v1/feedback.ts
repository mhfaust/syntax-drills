import { createHostedFeedback } from '../../server/hosted.ts';

/* Vercel serves each file in api/ at its own path. server/feedbackApi.ts handles this one. */
export default { fetch: createHostedFeedback(process.env) };
