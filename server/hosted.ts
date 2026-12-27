import { createClient } from '@libsql/client/http';
import { createSqlVaultStore } from './sqlVaultStore.ts';
import { createSyncApi } from './syncApi.ts';
import type { VaultStore } from './vaultStore.ts';

type Env = Record<string, string | undefined>;

/**
 * The sync API on Vercel, with its data in Turso. Only the production deployment has these
 * settings, so previews have no sync and can't touch real history.
 */
export function createHostedApi(
  env: Env,
  openStore: (url: string, authToken: string) => Promise<VaultStore> = openTurso,
): (request: Request) => Promise<Response> {
  const {
    VITE_APP_ORIGIN: appOrigin,
    TURSO_DATABASE_URL: databaseUrl,
    TURSO_AUTH_TOKEN: authToken,
  } = env;
  if (!appOrigin || !databaseUrl || !authToken) {
    return () => Promise.resolve(unavailable());
  }
  const appHost = new URL(appOrigin).hostname;
  let api: Promise<ReturnType<typeof createSyncApi>> | undefined;

  async function start() {
    return createSyncApi({
      store: await openStore(databaseUrl!, authToken!),
      isAppHost: (hostname) => hostname === appHost,
    });
  }

  return async (request) => {
    /* Kept between requests, except after a failure, so the next request tries again. */
    api ??= start();
    try {
      return await (
        await api
      )(request);
    } catch (error) {
      api = undefined;
      console.error('Sync API could not start:', error);
      return unavailable();
    }
  };
}

function openTurso(url: string, authToken: string): Promise<VaultStore> {
  return createSqlVaultStore(createClient({ url, authToken }));
}

function unavailable(): Response {
  return Response.json(
    { error: { code: 'unavailable', message: "Sync isn't available right now." } },
    { status: 503, headers: { 'Cache-Control': 'no-store' } },
  );
}
