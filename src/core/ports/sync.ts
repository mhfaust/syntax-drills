/** Keeps this browser's history the same as in the learner's other browsers. Off by default. */
export interface Sync {
  status(): SyncStatus;
  /** Resolves once the status is what this browser remembers, without waiting for the server. */
  ready(): Promise<void>;
  /** Calls back when the status changes. Returns a function that stops it. */
  subscribe(listener: () => void): () => void;
  /** Calls back when attempts from other browsers have been added here. */
  onReceived(listener: () => void): () => void;

  /** Makes a sync code. Nothing is sent or saved until it's used to turn sync on. */
  newCode(): string;
  /** A typed code in its usual form, or null if it has a typo. */
  readCode(text: string): string | null;
  /** The code in use, to show the learner. */
  currentCode(): Promise<string | null>;

  /** Starts a synced history with a new code, and uploads this browser's. */
  turnOn(code: string): Promise<void>;
  /** How many attempts a code's synced history has, to ask before joining it. */
  lookUp(code: string): Promise<{ itemCount: number }>;
  /** Combines this browser's history with a code's. */
  join(code: string): Promise<void>;
  /** Forgets the code here, or that the synced history was deleted. No history is removed. */
  stop(): Promise<void>;
  /** Erases the server's copy, which stops sync in every browser. None loses its history. */
  deleteSynced(): Promise<void>;
  /** Makes the synced history again after the server lost it (the problem is 'missing'). */
  uploadAgain(): Promise<void>;

  /** Sends what is waiting. Never throws: problems go in the status. */
  push(): Promise<void>;
  /** Sends what is waiting and receives what is new. Never throws either. */
  syncNow(): Promise<void>;
}

export type SyncStatus =
  /** `deleted`: it was on, and the synced history was deleted from another browser. */
  | { on: false; deleted: boolean }
  | {
      on: true;
      busy: boolean;
      /** When this browser last had everything, or null if it never did. */
      syncedAt: string | null;
      /** How many attempts the server doesn't have yet. */
      waiting: number;
      problem: SyncProblem | null;
    };

export type SyncProblem =
  /** Offline, or the server isn't working. It is tried again by itself. */
  | 'unreachable'
  /** The server has no history for the code. The learner decides whether to upload it again. */
  | 'missing'
  /** The synced history is as large as it may be. */
  | 'full'
  /** A newer version of the app sent something this one can't read. */
  | 'outdated';

/** Why turning sync on, joining or deleting failed. */
export class SyncError extends Error {
  readonly reason: SyncProblem | 'deleted';

  constructor(reason: SyncProblem | 'deleted', detail: string = reason) {
    super(detail);
    this.name = 'SyncError';
    this.reason = reason;
  }
}
