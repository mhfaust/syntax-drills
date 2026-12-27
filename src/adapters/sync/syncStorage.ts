import type { StoredAttempt } from '@/core/model/attemptFormat';

/** What this browser remembers about sync while it's on. */
export type SyncState = {
  code: string;
  vaultId: string;
  /** Everything up to here has been received. */
  cursor: number;
  syncedAt: string | null;
  /** Ids of attempts the server won't take. They stay here and aren't sent again. */
  rejected: string[];
};

/**
 * The part of the browser's storage that syncing needs. Attempts that are recorded or imported
 * while sync is on are put in the outbox by the attempt store, in the same transaction.
 */
export interface SyncStorage {
  /** The state if sync is on, or why it's off. */
  read(): Promise<{ state: SyncState | null; deleted: boolean }>;
  /** Turns sync on, with every attempt here in the outbox and nothing received yet. */
  start(code: string, vaultId: string): Promise<SyncState>;
  /** Turns it off. `deleted` is remembered, so the app can say why. */
  stop(options: { deleted: boolean }): Promise<void>;
  /** The next attempts in the outbox. */
  waiting(limit: number): Promise<StoredAttempt[]>;
  waitingCount(): Promise<number>;
  /** Takes attempts out of the outbox, because the server has them or won't take them. */
  settle(ids: { stored: readonly string[]; rejected: readonly string[] }): Promise<void>;
  /**
   * Adds received attempts and moves the cursor, both or neither. They leave the outbox if they
   * were in it. Returns how many weren't here yet.
   */
  receive(attempts: readonly StoredAttempt[], cursor: number): Promise<number>;
  /** Notes that this browser had everything at this time. */
  synced(at: string): Promise<void>;
}
