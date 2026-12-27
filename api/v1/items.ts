import { createHostedApi } from '../../server/hosted.ts';

/* Vercel serves each file in api/ at its own path. server/syncApi.ts handles them all. */
export default { fetch: createHostedApi(process.env) };
