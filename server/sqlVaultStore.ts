import { randomUUID } from 'node:crypto';
import type { Client, InArgs, Row } from '@libsql/client';
import type { Vault, VaultStore } from './vaultStore.ts';

/*
 * The triggers keep each vault's totals right, whoever adds an item and however often it is sent:
 * an insert that is skipped because the item exists doesn't fire them.
 */
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS vaults (
    id         TEXT PRIMARY KEY,
    token_hash BLOB NOT NULL UNIQUE,
    item_count INTEGER NOT NULL DEFAULT 0,
    bytes      INTEGER NOT NULL DEFAULT 0,
    deleted    INTEGER NOT NULL DEFAULT 0
  )`,
  /* AUTOINCREMENT never reuses a number, so a cursor can't skip an item that came later. */
  `CREATE TABLE IF NOT EXISTS items (
    seq      INTEGER PRIMARY KEY AUTOINCREMENT,
    vault_id TEXT NOT NULL REFERENCES vaults (id),
    item_id  BLOB NOT NULL,
    v        INTEGER NOT NULL,
    nonce    BLOB NOT NULL,
    data     BLOB NOT NULL,
    UNIQUE (vault_id, item_id)
  )`,
  `CREATE INDEX IF NOT EXISTS items_by_vault ON items (vault_id, seq)`,
  `CREATE TRIGGER IF NOT EXISTS count_item AFTER INSERT ON items BEGIN
    UPDATE vaults SET item_count = item_count + 1, bytes = bytes + length(NEW.data)
    WHERE id = NEW.vault_id;
  END`,
];

/**
 * Keeps vaults in SQLite: a file on your computer, or Turso. Changes that belong together go in
 * one batch, which is a transaction, so requests at the same time can't get between them.
 */
export async function createSqlVaultStore(client: Client): Promise<VaultStore> {
  await client.batch(SCHEMA, 'write');

  const query = async (sql: string, args: InArgs) => (await client.execute({ sql, args })).rows;

  async function find(tokenHash: Uint8Array): Promise<Vault | undefined> {
    const [row] = await query('SELECT * FROM vaults WHERE token_hash = ?', [tokenHash]);
    return row && toVault(row);
  }

  return {
    find,

    async create(tokenHash) {
      await query(
        'INSERT INTO vaults (id, token_hash) VALUES (?, ?) ON CONFLICT (token_hash) DO NOTHING',
        [randomUUID(), tokenHash],
      );
      return (await find(tokenHash))!;
    },

    async delete(vaultId) {
      await client.batch(
        [
          {
            sql: 'UPDATE vaults SET deleted = 1, item_count = 0, bytes = 0 WHERE id = ?',
            args: [vaultId],
          },
          { sql: 'DELETE FROM items WHERE vault_id = ?', args: [vaultId] },
        ],
        'write',
      );
    },

    async existing(vaultId, ids) {
      const rows = await query(
        `SELECT hex(item_id) AS id FROM items
         WHERE vault_id = ? AND item_id IN (${ids.map(() => '?').join(', ')})`,
        [vaultId, ...ids],
      );
      return new Set(rows.map((row) => String(row['id']).toLowerCase()));
    },

    async add(vaultId, items) {
      const results = await client.batch(
        [
          ...items.map(({ id, v, nonce, data }) => ({
            sql: `INSERT INTO items (vault_id, item_id, v, nonce, data)
                  SELECT id, ?, ?, ?, ? FROM vaults WHERE id = ? AND deleted = 0
                  ON CONFLICT (vault_id, item_id) DO NOTHING`,
            args: [id, v, nonce, data, vaultId],
          })),
          { sql: 'SELECT 1 FROM vaults WHERE id = ? AND deleted = 0', args: [vaultId] },
        ],
        'write',
      );
      return results.at(-1)!.rows.length > 0;
    },

    async list(vaultId, { after, limit, maxBytes }) {
      /* Sizes first, so a page of large items isn't read only to be cut short. */
      const sizes = await query(
        `SELECT seq, length(data) AS size FROM items
         WHERE vault_id = ? AND seq > ? ORDER BY seq LIMIT ?`,
        [vaultId, after, limit + 1],
      );
      let bytes = 0;
      let count = 0;
      for (const row of sizes.slice(0, limit)) {
        bytes += Number(row['size']);
        if (count > 0 && bytes > maxBytes) {
          break;
        }
        count++;
      }
      if (count === 0) {
        return { items: [], next: after, more: false };
      }
      const next = Number(sizes[count - 1]!['seq']);
      const rows = await query(
        `SELECT item_id, v, nonce, data FROM items
         WHERE vault_id = ? AND seq > ? AND seq <= ? ORDER BY seq`,
        [vaultId, after, next],
      );
      return {
        items: rows.map((row) => ({
          id: toBytes(row['item_id']),
          v: Number(row['v']),
          nonce: toBytes(row['nonce']),
          data: toBytes(row['data']),
        })),
        next,
        more: count < sizes.length,
      };
    },
  };
}

function toVault(row: Row): Vault {
  return {
    id: String(row['id']),
    deleted: Number(row['deleted']) !== 0,
    itemCount: Number(row['item_count']),
    bytes: Number(row['bytes']),
  };
}

function toBytes(value: unknown): Uint8Array {
  return new Uint8Array(value as ArrayBuffer);
}
