import { mkdir } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import { createClient } from '@libsql/client';
import type { Connect, Plugin } from 'vite';
import { createSqlVaultStore } from './sqlVaultStore.ts';
import { createSyncApi } from './syncApi.ts';

/** Runs the sync API in dev and preview, with its data in a file. It needs no cloud account. */
export function syncServer(databaseFile: string): Plugin {
  let api: Promise<ReturnType<typeof createSyncApi>> | undefined;

  async function start() {
    await mkdir(path.dirname(databaseFile), { recursive: true });
    const client = createClient({ url: pathToFileURL(databaseFile).href });
    return createSyncApi({
      store: await createSqlVaultStore(client),
      /* Java runs at 127.0.0.1 (see src/languages/java/runner/origins.ts). */
      isAppHost: (hostname) => hostname === 'localhost',
    });
  }

  const middleware: Connect.NextHandleFunction = (req, res, next) => {
    if (!req.url?.startsWith('/api/')) {
      next();
      return;
    }
    /* Started by the first request, so nothing is created until sync is used. */
    api ??= start();
    api
      .then((handle) => handle(toRequest(req)))
      .then((response) => send(response, res))
      .catch(next);
  };

  return {
    name: 'sync-server',
    configureServer: (server) => void server.middlewares.use(middleware),
    configurePreviewServer: (server) => void server.middlewares.use(middleware),
  };
}

function toRequest(req: IncomingMessage): Request {
  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  return new Request(new URL(req.url!, `http://${req.headers.host}`), {
    method: req.method,
    headers: Object.entries(req.headers).flatMap(([name, value]): [string, string][] =>
      value === undefined ? [] : [[name, String(value)]],
    ),
    ...(hasBody && { body: Readable.toWeb(req) as ReadableStream, duplex: 'half' }),
  });
}

async function send(response: Response, res: ServerResponse): Promise<void> {
  res.statusCode = response.status;
  for (const [name, value] of response.headers) {
    res.setHeader(name, value);
  }
  res.end(Buffer.from(await response.arrayBuffer()));
}
