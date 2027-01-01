import type { Client, Row } from '@libsql/client';

/** What someone sent. `details` is about the app and the exercise, as JSON. */
export type NewFeedback = {
  kind: string;
  message: string;
  contact: string | null;
  details: string;
};

export type Feedback = NewFeedback & {
  reference: string;
  /** The day it arrived, in UTC ('2027-01-05'). The time isn't kept. */
  createdOn: string;
  done: boolean;
};

export interface FeedbackStore {
  /** Saves a message, or returns false if there have been too many, today or in total. */
  add(
    message: NewFeedback & { reference: string },
    today: string,
    limits: { perDay: number; total: number },
  ): Promise<boolean>;
  /** Deletes what has been kept for its full time. */
  deleteOld(today: string): Promise<void>;
  /** Messages that aren't closed, newest first. */
  open(): Promise<Feedback[]>;
  find(reference: string): Promise<Feedback | undefined>;
  /** Closes a message and erases its contact details. Returns false if there is none. */
  close(reference: string): Promise<boolean>;
  /** Deletes a message. Returns false if there is none. */
  erase(reference: string): Promise<boolean>;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS feedback (
    reference  TEXT PRIMARY KEY,
    created_on TEXT NOT NULL,
    kind       TEXT NOT NULL,
    message    TEXT NOT NULL,
    contact    TEXT,
    details    TEXT NOT NULL,
    done       INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE INDEX IF NOT EXISTS feedback_by_day ON feedback (created_on)`,
];

const DELETE_OLD = `DELETE FROM feedback WHERE created_on < date(?, '-1 year')`;

/** Keeps feedback in SQLite: a file on your computer, or Turso. Not in the sync database. */
export async function createFeedbackStore(client: Client): Promise<FeedbackStore> {
  await client.batch(SCHEMA, 'write');

  const changed = async (sql: string, reference: string) =>
    (await client.execute({ sql, args: [reference] })).rowsAffected > 0;

  return {
    async add({ reference, kind, message, contact, details }, today, { perDay, total }) {
      const results = await client.batch(
        [
          { sql: DELETE_OLD, args: [today] },
          /* One statement, so messages arriving together can't all take the last place. */
          {
            sql: `INSERT INTO feedback (reference, created_on, kind, message, contact, details)
                  SELECT ?, ?, ?, ?, ?, ?
                  WHERE (SELECT count(*) FROM feedback WHERE created_on = ?) < ?
                    AND (SELECT count(*) FROM feedback) < ?`,
            args: [reference, today, kind, message, contact, details, today, perDay, total],
          },
        ],
        'write',
      );
      return results[1]!.rowsAffected > 0;
    },

    async deleteOld(today) {
      await client.execute({ sql: DELETE_OLD, args: [today] });
    },

    async open() {
      const { rows } = await client.execute(
        'SELECT * FROM feedback WHERE done = 0 ORDER BY created_on DESC, rowid DESC',
      );
      return rows.map(toFeedback);
    },

    async find(reference) {
      const { rows } = await client.execute({
        sql: 'SELECT * FROM feedback WHERE reference = ?',
        args: [reference],
      });
      return rows[0] && toFeedback(rows[0]);
    },

    close: (reference) =>
      changed('UPDATE feedback SET done = 1, contact = NULL WHERE reference = ?', reference),
    erase: (reference) => changed('DELETE FROM feedback WHERE reference = ?', reference),
  };
}

function toFeedback(row: Row): Feedback {
  return {
    reference: String(row['reference']),
    createdOn: String(row['created_on']),
    kind: String(row['kind']),
    message: String(row['message']),
    contact: row['contact'] === null ? null : String(row['contact']),
    details: String(row['details']),
    done: Number(row['done']) !== 0,
  };
}
