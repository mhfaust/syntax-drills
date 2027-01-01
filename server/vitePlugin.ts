import { mkdir } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import { createClient, type Client } from '@libsql/client';
import type { Connect, Plugin } from 'vite';
import { createFeedbackApi } from './feedbackApi.ts';
import { createFeedbackStore } from './feedbackStore.ts';
import { createSqlVaultStore } from './sqlVaultStore.ts';
import { createSyncApi } from './syncApi.ts';

/** The files that hold each API's data. */
type Databases = { sync: string; feedback: string };

/** Runs the APIs in dev and preview, with their data in files. They need no cloud account. */
export function apiServer(files: Databases): Plugin {
  /* Java runs at 127.0.0.1 (see src/languages/java/runner/origins.ts). */
  const isAppHost = (hostname: string) => hostname === 'localhost';
  /* Each is started by its first request, so nothing is created until it's used. */
  const sync = once(async () =>
    createSyncApi({ store: await createSqlVaultStore(await openFile(files.sync)), isAppHost }),
  );
  const feedback = once(async () =>
    createFeedbackApi({
      store: await createFeedbackStore(await openFile(files.feedback)),
      isAppHost,
    }),
  );

  const middleware: Connect.NextHandleFunction = (req, res, next) => {
    if (!req.url?.startsWith('/api/')) {
      next();
      return;
    }
    const api = /^\/api\/v1\/feedback(\?|$)/.test(req.url) ? feedback() : sync();
    api
      .then((handle) => handle(toRequest(req)))
      .then((response) => send(response, res))
      .catch(next);
  };

  return {
    name: 'api-server',
    configureServer: (server) => void server.middlewares.use(middleware),
    configurePreviewServer: (server) => void server.middlewares.use(middleware),
  };
}

function once<T>(start: () => Promise<T>): () => Promise<T> {
  let started: Promise<T> | undefined;
  return () => (started ??= start());
}

async function openFile(file: string): Promise<Client> {
  await mkdir(path.dirname(file), { recursive: true });
  return createClient({ url: pathToFileURL(file).href });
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
