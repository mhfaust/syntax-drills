import { createClient, type Client } from '@libsql/client/http';
import { createFeedbackApi } from './feedbackApi.ts';
import { createFeedbackStore, type FeedbackStore } from './feedbackStore.ts';
import { json, type Api } from './http.ts';
import { createSqlVaultStore } from './sqlVaultStore.ts';
import { createSyncApi } from './syncApi.ts';
import type { VaultStore } from './vaultStore.ts';

/*
 * The APIs on Vercel, each with its own database in Turso. Only the production deployment has
 * these settings, so previews have no sync or feedback and can't touch real data.
 */
type Env = Record<string, string | undefined>;
type OpenStore<Store> = (url: string, authToken: string) => Promise<Store>;

export function createHostedApi(
  env: Env,
  openStore: OpenStore<VaultStore> = inTurso(createSqlVaultStore),
): Api {
  return hosted({
    name: 'Sync',
    appOrigin: env['VITE_APP_ORIGIN'],
    databaseUrl: env['TURSO_DATABASE_URL'],
    authToken: env['TURSO_AUTH_TOKEN'],
    openStore,
    createApi: createSyncApi,
  });
}

export function createHostedFeedback(
  env: Env,
  openStore: OpenStore<FeedbackStore> = inTurso(createFeedbackStore),
): Api {
  return hosted({
    name: 'Feedback',
    appOrigin: env['VITE_APP_ORIGIN'],
    databaseUrl: env['FEEDBACK_DATABASE_URL'],
    authToken: env['FEEDBACK_AUTH_TOKEN'],
    openStore,
    createApi: createFeedbackApi,
  });
}

type Hosted<Store> = {
  name: string;
  appOrigin: string | undefined;
  databaseUrl: string | undefined;
  authToken: string | undefined;
  openStore: OpenStore<Store>;
  createApi(options: { store: Store; isAppHost(hostname: string): boolean }): Api;
};

function hosted<Store>(options: Hosted<Store>): Api {
  const { name, appOrigin, databaseUrl, authToken, openStore, createApi } = options;
  const unavailable = () =>
    json(503, { error: { code: 'unavailable', message: `${name} isn't available right now.` } });
  if (!appOrigin || !databaseUrl || !authToken) {
    return () => Promise.resolve(unavailable());
  }
  const appHost = new URL(appOrigin).hostname;
  let api: Promise<Api> | undefined;

  const start = async () =>
    createApi({
      store: await openStore(databaseUrl, authToken),
      isAppHost: (hostname) => hostname === appHost,
    });

  return async (request) => {
    /* Kept between requests, except after a failure, so the next request tries again. */
    api ??= start();
    try {
      return await (
        await api
      )(request);
    } catch (error) {
      api = undefined;
      console.error(`${name} API could not start:`, error);
      return unavailable();
    }
  };
}

function inTurso<Store>(create: (client: Client) => Promise<Store>): OpenStore<Store> {
  return (url, authToken) => create(createClient({ url, authToken }));
}
