import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { Item, Vault, VaultStore } from './vaultStore.ts';

/*
 * The sync API (see docs/sync-design.md). It takes and returns web-standard requests, so the dev
 * server and Vercel can both run it. Never log a request's body or its Authorization header.
 */
export const LIMITS = {
  /** Vercel refuses requests and responses over 4.5 MB. */
  requestBytes: 4_000_000,
  itemsPerRequest: 500,
  itemBytes: 64 * 1024,
  vaultBytes: 50_000_000,
};

/** Leaves room for base64, which adds a third, and for the ids and nonces of a full page. */
const PAGE_DATA_BYTES = 2_800_000;

const ID_BYTES = 32;
const NONCE_BYTES = 12;

type Options = {
  store: VaultStore;
  /**
   * Whether a request came to the app's own address. The page that runs Java is served by the
   * same deployment at another address, and has no business here.
   */
  isAppHost(hostname: string): boolean;
  limits?: Partial<typeof LIMITS>;
};

type RejectReason = 'invalid' | 'too_large';

class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const itemsBody = z.object({
  /* Only the id has to be a string here, so one bad item can be reported by its id. */
  items: z.array(z.looseObject({ id: z.string() })),
});

const envelope = z.object({
  v: z.int().min(1).max(255),
  id: bytes(ID_BYTES),
  nonce: bytes(NONCE_BYTES),
  data: z.base64url().min(1),
});

export function createSyncApi(options: Options): (request: Request) => Promise<Response> {
  return async (request) => {
    try {
      return await route(request, options);
    } catch (error) {
      if (error instanceof ApiError) {
        const { status, code, message } = error;
        return json(status, { error: { code, message } });
      }
      console.error('Sync API:', error);
      return json(500, { error: { code: 'internal', message: 'Something went wrong.' } });
    }
  };
}

async function route(request: Request, { store, isAppHost, limits }: Options): Promise<Response> {
  const url = new URL(request.url);
  if (!isAppHost(url.hostname)) {
    throw new ApiError(403, 'wrong_address', "Sync isn't available at this address.");
  }
  switch (`${request.method} ${url.pathname}`) {
    case 'POST /api/v1/vault':
      return json(200, describe(usable(await store.create(tokenHash(request)))));

    case 'GET /api/v1/vault':
      return json(200, describe(await openVault(request, store)));

    case 'DELETE /api/v1/vault': {
      /* Repeating it is fine, in case the first reply got lost. */
      const vault = found(await store.find(tokenHash(request)));
      await store.delete(vault.id);
      return new Response(null, { status: 204, headers: NO_STORE });
    }

    case 'POST /api/v1/items':
      return addItems(request, store, { ...LIMITS, ...limits });

    case 'GET /api/v1/items':
      return listItems(request, url, store);

    default:
      throw new ApiError(404, 'not_found', 'There is nothing here.');
  }
}

async function addItems(request: Request, store: VaultStore, limits: typeof LIMITS) {
  const vault = await openVault(request, store);
  const body = itemsBody.safeParse(await readJson(request, limits.requestBytes));
  if (!body.success) {
    throw new ApiError(400, 'invalid', 'Expected a list of items, each with an id.');
  }
  if (body.data.items.length > limits.itemsPerRequest) {
    throw new ApiError(413, 'too_large', `Send at most ${limits.itemsPerRequest} items at once.`);
  }

  const accepted = new Map<string, Item>();
  const rejected: { id: string; reason: RejectReason }[] = [];
  for (const raw of body.data.items) {
    const item = parseItem(raw, limits.itemBytes);
    if (typeof item === 'string') {
      rejected.push({ id: raw.id, reason: item });
    } else if (!accepted.has(raw.id)) {
      accepted.set(raw.id, item);
    }
  }

  const items = [...accepted.values()];
  if (items.length > 0) {
    await checkRoom(vault, items, store, limits.vaultBytes);
    if (!(await store.add(vault.id, items))) {
      throw deleted();
    }
  }
  return json(200, { stored: [...accepted.keys()], rejected });
}

/** Items the vault already has take no room, so sending them again works even when it's full. */
async function checkRoom(
  vault: Vault,
  items: Item[],
  store: VaultStore,
  maxBytes: number,
): Promise<void> {
  const size = (list: Item[]) => list.reduce((sum, { data }) => sum + data.length, 0);
  if (vault.bytes + size(items) <= maxBytes) {
    return;
  }
  const existing = await store.existing(
    vault.id,
    items.map(({ id }) => id),
  );
  const added = items.filter(({ id }) => !existing.has(Buffer.from(id).toString('hex')));
  if (added.length > 0 && vault.bytes + size(added) > maxBytes) {
    throw new ApiError(507, 'vault_full', 'This synced history is full.');
  }
}

async function listItems(request: Request, url: URL, store: VaultStore) {
  const vault = await openVault(request, store);
  const after = wholeNumber(url, 'after', 0);
  const limit = wholeNumber(url, 'limit', LIMITS.itemsPerRequest);
  if (limit < 1 || limit > LIMITS.itemsPerRequest) {
    throw new ApiError(400, 'invalid', `limit goes from 1 to ${LIMITS.itemsPerRequest}.`);
  }
  const { items, next, more } = await store.list(vault.id, {
    after,
    limit,
    maxBytes: PAGE_DATA_BYTES,
  });
  return json(200, {
    vaultId: vault.id,
    items: items.map(({ v, id, nonce, data }) => ({
      v,
      id: encode(id),
      nonce: encode(nonce),
      data: encode(data),
    })),
    next,
    more,
  });
}

/* ---------------------------------------------------------------- vaults */

/** The server keeps only this, so its database can't be used to open vaults. */
function tokenHash(request: Request): Uint8Array {
  const [, token] =
    /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(request.headers.get('Authorization') ?? '') ?? [];
  if (token === undefined) {
    throw new ApiError(401, 'no_token', 'This needs an access token.');
  }
  return new Uint8Array(createHash('sha256').update(token).digest());
}

async function openVault(request: Request, store: VaultStore): Promise<Vault> {
  return usable(found(await store.find(tokenHash(request))));
}

function found(vault: Vault | undefined): Vault {
  if (!vault) {
    throw new ApiError(404, 'no_vault', 'There is no synced history for this code.');
  }
  return vault;
}

/* A deleted vault never comes back, even for someone who has its code. */
function usable(vault: Vault): Vault {
  if (vault.deleted) {
    throw deleted();
  }
  return vault;
}

function deleted(): ApiError {
  return new ApiError(410, 'deleted', 'This synced history was deleted.');
}

function describe({ id, itemCount }: Vault) {
  return { vaultId: id, itemCount };
}

/* ---------------------------------------------------------------- requests and replies */

const NO_STORE = { 'Cache-Control': 'no-store' };

function json(status: number, body: unknown): Response {
  return Response.json(body, { status, headers: NO_STORE });
}

function parseItem(raw: unknown, maxBytes: number): Item | RejectReason {
  const parsed = envelope.safeParse(raw);
  if (!parsed.success) {
    return 'invalid';
  }
  const { v, id, nonce } = parsed.data;
  const data = decode(parsed.data.data);
  return data.length > maxBytes ? 'too_large' : { v, id: decode(id), nonce: decode(nonce), data };
}

/** Base64url for exactly this many bytes. */
function bytes(length: number) {
  return z.base64url().refine((text) => decode(text).length === length);
}

function decode(text: string): Uint8Array {
  return new Uint8Array(Buffer.from(text, 'base64url'));
}

function encode(data: Uint8Array): string {
  return Buffer.from(data).toString('base64url');
}

function wholeNumber(url: URL, name: string, fallback: number): number {
  const text = url.searchParams.get(name);
  if (text === null) {
    return fallback;
  }
  const value = Number(text);
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(value)) {
    throw new ApiError(400, 'invalid', `${name} has to be a whole number.`);
  }
  return value;
}

/** Stops reading as soon as the body is too large, whatever its Content-Length says. */
async function readJson(request: Request, maxBytes: number): Promise<unknown> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of request.body ?? []) {
    size += chunk.length;
    if (size > maxBytes) {
      throw new ApiError(413, 'too_large', 'Send fewer items at once.');
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new ApiError(400, 'invalid', "The body isn't JSON.");
  }
}
