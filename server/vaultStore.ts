/**
 * An encrypted attempt. The server can't read it, and knows it only by an id that is already
 * scrambled when it arrives.
 */
export type Item = {
  id: Uint8Array;
  /** The version of the encryption envelope. */
  v: number;
  nonce: Uint8Array;
  data: Uint8Array;
};

export type Vault = {
  id: string;
  deleted: boolean;
  itemCount: number;
  /** The total size of the items' data. */
  bytes: number;
};

export type ItemPage = {
  items: Item[];
  /** Where the next page starts. */
  next: number;
  more: boolean;
};

/** One learner's encrypted history per vault. The rest of the server uses only this, not SQL. */
export interface VaultStore {
  /** Creates the vault unless there is one with this token, which it leaves as it is. */
  create(tokenHash: Uint8Array): Promise<Vault>;
  find(tokenHash: Uint8Array): Promise<Vault | undefined>;
  /** Erases the items, but remembers that the vault was deleted. */
  delete(vaultId: string): Promise<void>;
  /** Which of these ids the vault already has, in hex. */
  existing(vaultId: string, ids: readonly Uint8Array[]): Promise<Set<string>>;
  /**
   * Adds the items the vault doesn't have, all or none. Returns false, having added nothing, if
   * the vault was deleted in the meantime.
   */
  add(vaultId: string, items: readonly Item[]): Promise<boolean>;
  /**
   * The items after a cursor, in the order they arrived: at most `limit`, and at most `maxBytes`
   * of data unless the first alone is larger.
   */
  list(
    vaultId: string,
    page: { after: number; limit: number; maxBytes: number },
  ): Promise<ItemPage>;
}
