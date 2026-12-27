import { z } from 'zod';
import type { Envelope } from '@/adapters/sync/envelope';
import { SyncError, type SyncProblem } from '@/core/ports/sync';

const TIMEOUT_MS = 30_000;

const vaultReply = z.object({ vaultId: z.string(), itemCount: z.number() });
const sendReply = z.object({
  stored: z.array(z.string()),
  rejected: z.array(z.object({ id: z.string(), reason: z.string() })),
});
const receiveReply = z.object({
  vaultId: z.string(),
  items: z.array(z.object({ v: z.number(), id: z.string(), nonce: z.string(), data: z.string() })),
  next: z.number(),
  more: z.boolean(),
});
const errorReply = z.object({ error: z.object({ code: z.string() }) });

const REASONS: Record<string, SyncProblem | 'deleted'> = {
  no_vault: 'missing',
  deleted: 'deleted',
  vault_full: 'full',
};

export type SyncApiClient = ReturnType<typeof createSyncApiClient>;

/** Every failure is a SyncError. Any that it doesn't know counts as the server being unreachable. */
export function createSyncApiClient(accessToken: string, fetch: typeof globalThis.fetch) {
  async function call<T>(
    method: string,
    path: string,
    reply: z.ZodType<T>,
    body?: unknown,
  ): Promise<T> {
    let status: number;
    let json: unknown;
    try {
      const response = await fetch(`/api/v1${path}`, {
        method,
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: 'no-store',
        signal: AbortSignal.timeout(TIMEOUT_MS),
        ...(body !== undefined && { body: JSON.stringify(body) }),
      });
      status = response.status;
      json = status === 204 ? null : await response.json();
    } catch (error) {
      throw new SyncError('unreachable', String(error));
    }
    if (status >= 400) {
      const code = errorReply.safeParse(json).data?.error.code ?? '';
      throw new SyncError(REASONS[code] ?? 'unreachable', `${status} ${code}`);
    }
    const parsed = reply.safeParse(json);
    if (!parsed.success) {
      throw new SyncError('unreachable', 'The reply is not from the sync server');
    }
    return parsed.data;
  }

  return {
    createVault: () => call('POST', '/vault', vaultReply),
    checkVault: () => call('GET', '/vault', vaultReply),
    deleteVault: () => call('DELETE', '/vault', z.null()),
    send: (items: Envelope[]) => call('POST', '/items', sendReply, { items }),
    receive: (after: number) => call('GET', `/items?after=${after}`, receiveReply),
  };
}
