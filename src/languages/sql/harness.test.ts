import { readFileSync } from 'node:fs';
import path from 'node:path';
import { loadPyodide } from 'pyodide';
import { beforeAll, describe, expect, it } from 'vitest';
import type { GradeResult } from '@/core/ports/language';
import { installSqlHarness, type SqlHarness } from '@/languages/sql/harness';
import type { SqlPayload } from '@/languages/sql/sqlTemplate';

/* Runs the real grader in Node's Pyodide, the same build and SQLite the browser uses. */
let harness: SqlHarness;
beforeAll(async () => {
  const source = readFileSync(path.join(import.meta.dirname, 'harness/drill_sql.py'), 'utf8');
  harness = installSqlHarness(await loadPyodide(), source);
}, 30_000);

/* Every visible customer has an order. The hidden rows add one without, and a stray order. */
const tables: SqlPayload['tables'] = [
  {
    name: 'customers',
    columns: [
      { name: 'id', type: 'integer' },
      { name: 'name', type: 'text' },
    ],
    rows: [
      [1, 'Ana'],
      [2, 'Ben'],
      [3, 'Eli'],
    ],
    hiddenRows: [[4, 'Fay']],
  },
  {
    name: 'orders',
    columns: [
      { name: 'id', type: 'integer' },
      { name: 'customer_id', type: 'integer' },
      { name: 'total', type: 'real' },
    ],
    rows: [
      [1, 1, 20],
      [2, 1, 35.5],
      [3, 2, 15],
      [4, 3, 8],
      [5, 3, 9.25],
    ],
    hiddenRows: [[6, null, 50]],
  },
];

type Options = Partial<Pick<SqlPayload, 'ordered' | 'columnNames' | 'changes' | 'require'>>;

const grade = (solution: string, code: string, options: Options = {}) =>
  harness.grade(
    {
      tables,
      solution,
      ordered: false,
      columnNames: false,
      changes: false,
      require: [],
      ...options,
    },
    code,
  );

const NAMES = 'SELECT name FROM customers';
const ORDER_COUNTS = `SELECT c.name, COUNT(o.id)
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
GROUP BY c.name`;

describe('right answers', () => {
  it.each<[string, string, string, Options?]>([
    ['the solution itself', ORDER_COUNTS, ORDER_COUNTS],
    ['a trailing semicolon and comment', NAMES, `${NAMES}; -- done`],
    [
      'a subquery instead of a join',
      ORDER_COUNTS,
      'SELECT name, (SELECT COUNT(*) FROM orders WHERE customer_id = c.id) FROM customers c',
    ],
    [
      'the join written from the other side',
      ORDER_COUNTS,
      ORDER_COUNTS.replace('customers c', 'orders o').replace(
        'LEFT JOIN orders o',
        'RIGHT JOIN customers c',
      ),
    ],
    ['a WITH query', NAMES, 'WITH c AS (SELECT * FROM customers) SELECT name FROM c'],
    ['rows in another order, when none is asked for', NAMES, `${NAMES} ORDER BY name DESC`],
    ['other column names, when none are asked for', NAMES, 'SELECT name AS who FROM customers'],
    [
      'column names in another case',
      'SELECT name AS who FROM customers',
      'SELECT name AS WHO FROM customers',
      { columnNames: true },
    ],
    [
      'decimals that differ only by rounding',
      'SELECT SUM(total) / 3 FROM orders',
      'SELECT SUM(total / 3) FROM orders',
    ],
  ])('passes %s', (_, solution, code, options) => {
    expect(grade(solution, code, options)).toEqual({ outcome: 'pass', idiomFlags: [] });
  });
});

describe('wrong answers', () => {
  const byTotal = 'SELECT id FROM orders ORDER BY total DESC';

  it.each<[string, string, string, string, string, Options?]>([
    ['missing rows', NAMES, `${NAMES} WHERE id > 1`, 'sql.wrong-rows', '3 rows, but yours has 2'],
    [
      'repeated rows',
      'SELECT DISTINCT customer_id FROM orders',
      'SELECT customer_id FROM orders',
      'sql.wrong-rows',
      '3 rows, but yours has 5',
    ],
    [
      'wrong values',
      NAMES,
      'SELECT UPPER(name) FROM customers',
      'sql.wrong-rows',
      'not the right values',
    ],
    [
      'a number as text',
      'SELECT id FROM customers',
      "SELECT id || '' FROM customers",
      'sql.wrong-rows',
      'not the right values',
    ],
    [
      'a join without ON',
      ORDER_COUNTS,
      ORDER_COUNTS.replace(/ ON .*/, ''),
      'sql.wrong-rows',
      'not the right values',
    ],
    [
      'extra columns',
      NAMES,
      'SELECT * FROM customers',
      'sql.wrong-columns',
      '1 column, but yours has 2',
    ],
    [
      'a missing alias',
      'SELECT name AS who FROM customers',
      NAMES,
      'sql.wrong-column-names',
      '`who`',
      { columnNames: true },
    ],
    [
      'the wrong direction',
      byTotal,
      'SELECT id FROM orders ORDER BY total',
      'sql.wrong-order',
      'right rows',
      { ordered: true },
    ],
    [
      'LIKE with the wrong case, which SQLite would accept by default',
      `${NAMES} WHERE name LIKE 'A%'`,
      `${NAMES} WHERE name LIKE 'a%'`,
      'sql.wrong-rows',
      '1 row, but yours has 0',
    ],
    ['no code', NAMES, '', 'sql.no-query', 'SELECT'],
    ['only a comment', NAMES, '-- later', 'sql.no-query', 'SELECT'],
  ])('fails %s', (_, solution, code, errorClass, message, options) => {
    expect(grade(solution, code, options)).toMatchObject({
      outcome: 'fail',
      errorClass,
      message: expect.stringContaining(message),
    });
  });

  it('shows the expected and actual rows', () => {
    expect(
      grade(
        'SELECT name, id FROM customers WHERE id = 1',
        'SELECT name, NULL FROM customers WHERE id = 1',
      ).comparison,
    ).toEqual({
      expected: { columns: ['name', 'id'], rows: [['Ana', 1]] },
      actual: { columns: ['name', 'NULL'], rows: [['Ana', null]] },
    });
  });

  it("doesn't give away the solution in the expected column names", () => {
    const { comparison } = grade(
      'SELECT customer_id, COUNT(*), MAX(total) AS largest FROM orders GROUP BY customer_id',
      'SELECT customer_id, SUM(total), MAX(total) FROM orders GROUP BY customer_id',
    );
    expect(comparison?.expected.columns).toEqual(['customer_id', '(calculated)', 'largest']);
    expect(comparison?.actual.columns).toEqual(['customer_id', 'SUM(total)', 'MAX(total)']);
  });

  it('can show values JSON has no way to write', () => {
    const { comparison } = grade(NAMES, "SELECT 9e999 FROM customers UNION ALL SELECT x'ff'");
    expect(comparison?.actual.rows).toEqual([['inf'], ['inf'], ['inf'], ["b'\\xff'"]]);
  });
});

describe('hidden rows', () => {
  it.each([
    ['an inner join', ORDER_COUNTS.replace('LEFT ', '')],
    ['COUNT(*) over a left join', ORDER_COUNTS.replace('COUNT(o.id)', 'COUNT(*)')],
  ])('catch %s, which is right for the visible rows', (_, code) => {
    const result = grade(ORDER_COUNTS, code);
    expect(result).toMatchObject({ outcome: 'fail', errorClass: 'sql.wrong-rows' });
    expect(result.message).toContain(
      "Right for the rows shown, but not with these added:\ncustomers: (4, 'Fay')\norders: (6, NULL, 50)\n",
    );
    expect(result.comparison?.expected.rows).toContainEqual(['Fay', 0]);
  });

  it("aren't mentioned when the visible rows already show the mistake", () => {
    expect(grade(NAMES, `${NAMES} WHERE id > 1`).message).not.toContain('added');
  });
});

describe('answers that depend on how rows are stored', () => {
  it.each<[string, string, string, string, string, Options?]>([
    [
      'no ORDER BY',
      'SELECT id FROM orders ORDER BY id',
      'SELECT id FROM orders',
      'sql.wrong-order',
      'Check your ORDER BY',
      { ordered: true },
    ],
    [
      'LIMIT without ORDER BY',
      'SELECT id FROM orders ORDER BY id LIMIT 2',
      'SELECT id FROM orders LIMIT 2',
      'sql.depends-on-storage',
      'LIMIT',
    ],
    [
      'an ungrouped column',
      'SELECT customer_id, MIN(id) FROM orders GROUP BY customer_id',
      'SELECT customer_id, id FROM orders GROUP BY customer_id',
      'sql.depends-on-storage',
      'GROUP BY',
    ],
  ])('catches %s', (_, solution, code, errorClass, message, options) => {
    expect(grade(solution, code, options)).toMatchObject({
      outcome: 'fail',
      errorClass,
      message: expect.stringContaining(message),
    });
  });
});

describe('required keywords', () => {
  const options = { require: ['WITH'] };

  it('accepts one in any case', () => {
    const code = `with c as (${NAMES}) select name from c`;
    expect(grade(NAMES, code, options).outcome).toBe('pass');
  });

  it.each([
    ['is missing', NAMES],
    ['is only in a comment', `${NAMES} -- with`],
    ['is only in a string', `${NAMES} WHERE name <> 'with'`],
  ])('fails right rows when one %s', (_, code) => {
    expect(grade(NAMES, code, options)).toMatchObject({
      outcome: 'fail',
      errorClass: 'sql.missing-construct',
      message: expect.stringContaining('`WITH`'),
    });
  });

  it('explains wrong rows first', () => {
    expect(grade(NAMES, `${NAMES} WHERE id = 1`, options).errorClass).toBe('sql.wrong-rows');
  });
});

describe('errors', () => {
  it.each<[string, string, Partial<GradeResult>]>([
    [
      'a misspelled keyword',
      'SELECT name\nFORM customers',
      { outcome: 'syntax-error', errorClass: 'sql.syntax', line: 2 },
    ],
    [
      'an unfinished query',
      `${NAMES}\nWHERE`,
      { outcome: 'syntax-error', errorClass: 'sql.incomplete' },
    ],
    [
      'an unclosed quote',
      `${NAMES}\nWHERE name = 'Ana`,
      { outcome: 'syntax-error', errorClass: 'sql.unclosed-quote', line: 2 },
    ],
    [
      'two queries',
      `${NAMES}; ${NAMES}`,
      { outcome: 'syntax-error', errorClass: 'sql.several-statements' },
    ],
    [
      'an unknown column',
      'SELECT\n  nme\nFROM customers',
      { outcome: 'runtime-error', errorClass: 'sql.unknown-column', line: 2 },
    ],
    [
      'an unfilled blank',
      'SELECT ___ FROM customers',
      { outcome: 'runtime-error', errorClass: 'sql.unknown-column' },
    ],
    [
      'an unknown function',
      'SELECT LEN(name) FROM customers',
      { outcome: 'runtime-error', errorClass: 'sql.unknown-function' },
    ],
    [
      'an ambiguous column',
      'SELECT id FROM customers JOIN orders ON customer_id = customers.id',
      { outcome: 'runtime-error', errorClass: 'sql.ambiguous-column' },
    ],
    [
      'an aggregate in WHERE',
      `${NAMES} WHERE COUNT(*) > 1`,
      { outcome: 'runtime-error', errorClass: 'sql.misused-aggregate' },
    ],
    [
      'a window function in WHERE',
      `${NAMES} WHERE ROW_NUMBER() OVER (ORDER BY id) = 1`,
      { outcome: 'runtime-error', errorClass: 'sql.misused-window' },
    ],
    [
      'anything else',
      'SELECT ROUND() FROM customers',
      { outcome: 'runtime-error', errorClass: 'sql.error' },
    ],
  ])('explains %s', (_, code, expected) => {
    expect(grade(NAMES, code)).toMatchObject(expected);
  });

  it('says to use single quotes when text is in double quotes', () => {
    expect(grade(NAMES, `${NAMES}\nWHERE name = "Ana"`)).toMatchObject({
      errorClass: 'sql.unknown-column',
      message: expect.stringContaining("`'Ana'`"),
      line: 2,
    });
  });

  it('lists the tables there are', () => {
    expect(grade(NAMES, 'SELECT name FROM customer')).toMatchObject({
      errorClass: 'sql.unknown-table',
      message: expect.stringContaining('`customers`, `orders`'),
    });
  });

  it("doesn't list tables when there are none", () => {
    const payload = { tables: [], ordered: false, columnNames: false, changes: false, require: [] };
    expect(
      harness.grade({ ...payload, solution: 'SELECT 1' }, 'SELECT n FROM numbers'),
    ).toMatchObject({ errorClass: 'sql.unknown-table', message: 'There is no table `numbers`.' });
  });

  it('gives no line when the name is in several places', () => {
    const result = grade(NAMES, 'SELECT nme\nFROM customers\nORDER BY nme');
    expect(result.errorClass).toBe('sql.unknown-column');
    expect(result).not.toHaveProperty('line');
  });
});

describe('limits', () => {
  const COUNT_FOREVER = 'WITH RECURSIVE r(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM r)';

  it.each([
    'DELETE FROM customers',
    'DROP TABLE customers',
    'CREATE TABLE extra (id INTEGER)',
    'PRAGMA query_only = off',
    "ATTACH ':memory:' AS other",
    'BEGIN',
  ])('refuses %s', (code) => {
    expect(grade(NAMES, code)).toMatchObject({
      outcome: 'runtime-error',
      errorClass: 'sql.read-only',
    });
  });

  it('stops a query that never ends, and still works afterwards', () => {
    expect(grade(NAMES, `${COUNT_FOREVER} SELECT COUNT(*) FROM r`)).toMatchObject({
      outcome: 'timeout',
      errorClass: 'sql.timeout',
    });
    expect(grade(NAMES, NAMES).outcome).toBe('pass');
  });

  it('stops reading a result that never ends', () => {
    expect(grade(NAMES, `${COUNT_FOREVER} SELECT n FROM r`)).toMatchObject({
      outcome: 'fail',
      errorClass: 'sql.too-many-rows',
    });
  });

  it('refuses to build a huge value', () => {
    expect(grade(NAMES, 'SELECT zeroblob(900000000) FROM customers')).toMatchObject({
      outcome: 'runtime-error',
      message: expect.stringContaining('too big'),
    });
  });
});

describe('solutions', () => {
  it.each<[string, string, string, Options?]>([
    ['is broken', 'SELECT nme FROM customers', 'reference solution failed'],
    ['has LIMIT without ORDER BY', 'SELECT id FROM orders LIMIT 2', 'order rows are stored in'],
    [
      'sorts by a column with ties',
      'SELECT id FROM orders ORDER BY customer_id',
      'order rows are stored in',
      { ordered: true },
    ],
  ])("can't grade anything when one %s", (_, solution, message, options) => {
    expect(() => grade(solution, solution, options)).toThrow(message);
  });
});

describe('changes to tables', () => {
  const change = (solution: string, code: string, options: Options = {}) =>
    grade(solution, code, { changes: true, ...options });
  const INSERT = "INSERT INTO customers (id, name) VALUES (9, 'Gus')";
  const UPDATE = 'UPDATE orders SET total = total + 5 WHERE customer_id = 1';
  const DELETE = 'DELETE FROM orders WHERE total < 10';
  /* No visible order lacks a customer, but a hidden one does. */
  const DELETE_OTHERS = 'DELETE FROM orders WHERE customer_id <> 1 OR customer_id IS NULL';

  it.each([
    ['an INSERT', INSERT, INSERT],
    ['an INSERT without column names', INSERT, "INSERT INTO customers VALUES (9, 'Gus')"],
    ['an INSERT from a query', INSERT, "INSERT INTO customers (name, id) SELECT 'Gus', 9"],
    ['an UPDATE', UPDATE, UPDATE],
    [
      'an UPDATE written another way',
      UPDATE,
      "UPDATE orders SET total = 5 + total WHERE customer_id IN (SELECT id FROM customers WHERE name = 'Ana')",
    ],
    [
      'an UPDATE with WITH',
      UPDATE,
      `WITH c AS (SELECT 1 AS id) ${UPDATE.replace('= 1', '= (SELECT id FROM c)')}`,
    ],
    ['a DELETE', DELETE, `${DELETE}; -- done`],
    ['a DELETE that also returns rows', DELETE, `${DELETE} RETURNING id`],
    ['a DELETE of every row', 'DELETE FROM orders', 'DELETE FROM orders WHERE 1 = 1'],
    ['a table name in another case', DELETE, 'delete from ORDERS where total < 10'],
  ])('passes %s', (_, solution, code) => {
    expect(change(solution, code)).toEqual({ outcome: 'pass', idiomFlags: [] });
  });

  it.each([
    [
      'too many rows deleted',
      DELETE,
      'DELETE FROM orders',
      '`orders` should end up with 3 rows, but yours has 0.',
    ],
    ['every row updated', UPDATE, 'UPDATE orders SET total = total + 5', 'not the right values'],
    [
      'values in the wrong columns',
      INSERT,
      "INSERT INTO customers (name, id) VALUES (9, 'Gus')",
      'not the right values',
    ],
    [
      'a change that matches no rows',
      DELETE,
      'DELETE FROM orders WHERE total < 0',
      '`orders` should change',
    ],
    [
      'a change to the wrong table',
      DELETE,
      'DELETE FROM customers',
      "`customers` shouldn't change",
    ],
  ])('fails %s', (_, solution, code, message) => {
    expect(change(solution, code)).toMatchObject({
      outcome: 'fail',
      errorClass: 'sql.wrong-table',
      message: expect.stringContaining(message),
    });
  });

  it('shows the whole table that is wrong', () => {
    expect(change(INSERT, "INSERT INTO customers (name) VALUES ('Gus')").comparison).toEqual({
      expected: {
        columns: ['id', 'name'],
        rows: [
          [1, 'Ana'],
          [2, 'Ben'],
          [3, 'Eli'],
          [9, 'Gus'],
        ],
      },
      actual: {
        columns: ['id', 'name'],
        rows: [
          [1, 'Ana'],
          [2, 'Ben'],
          [3, 'Eli'],
          [null, 'Gus'],
        ],
      },
    });
  });

  it('catches a change that is only right for the visible rows', () => {
    const result = change(DELETE_OTHERS, 'DELETE FROM orders WHERE customer_id <> 1');
    expect(result).toMatchObject({ outcome: 'fail', errorClass: 'sql.wrong-table' });
    expect(result.message).toContain('Right for the rows shown, but not with these added:');
  });

  it('catches a change that depends on how rows are stored', () => {
    const first = 'DELETE FROM orders WHERE id = (SELECT MIN(id) FROM orders)';
    expect(
      change(first, 'DELETE FROM orders WHERE id = (SELECT id FROM orders LIMIT 1)'),
    ).toMatchObject({
      outcome: 'fail',
      errorClass: 'sql.depends-on-storage',
    });
  });

  it('checks required keywords', () => {
    const code = 'UPDATE orders SET total = total + 5 WHERE customer_id = 1';
    expect(change(UPDATE, code, { require: ['IN'] }).errorClass).toBe('sql.missing-construct');
  });

  it.each([
    ['a SELECT', 'SELECT * FROM orders'],
    ['no code', ''],
    ['only a comment', '-- later'],
  ])('asks for a change when given %s', (_, code) => {
    expect(change(DELETE, code)).toMatchObject({ outcome: 'fail', errorClass: 'sql.no-change' });
  });

  it.each([
    'DROP TABLE orders',
    'CREATE TABLE extra (id INTEGER)',
    'ALTER TABLE orders RENAME TO sales',
    'PRAGMA writable_schema = on',
    'DELETE FROM sqlite_master',
    'BEGIN',
    "ATTACH ':memory:' AS other",
    "VACUUM INTO '/tmp/copy.db'",
  ])('refuses %s', (code) => {
    const { outcome } = change(DELETE, code);
    expect(outcome).toBe('runtime-error');
    expect(change(DELETE, DELETE).outcome).toBe('pass');
  });

  it('names what is allowed', () => {
    expect(change(DELETE, 'DROP TABLE orders')).toMatchObject({
      errorClass: 'sql.not-allowed',
      message: expect.stringContaining('INSERT, UPDATE and DELETE'),
    });
  });

  it('explains an unknown column in an INSERT', () => {
    expect(change(INSERT, "INSERT INTO customers\n(id, nme) VALUES (9, 'Gus')")).toMatchObject({
      errorClass: 'sql.unknown-column',
      message: '`customers` has no column `nme`.',
      line: 2,
    });
  });

  it('stops inserts that never end or are too large', () => {
    const insert = (end: string) =>
      `INSERT INTO customers (id) WITH RECURSIVE r(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM r ${end}) SELECT n FROM r`;
    expect(change(INSERT, insert(''))).toMatchObject({ outcome: 'timeout' });
    expect(change(INSERT, insert('WHERE n < 2000'))).toMatchObject({
      outcome: 'fail',
      errorClass: 'sql.too-many-rows',
    });
    expect(change(INSERT, INSERT).outcome).toBe('pass');
  });

  it.each([
    ['only reads', NAMES, 'reference solution failed'],
    ['changes nothing', 'DELETE FROM orders WHERE id = 99', "doesn't change any table"],
    [
      'depends on storage',
      'DELETE FROM orders WHERE id = (SELECT id FROM orders LIMIT 1)',
      'order rows are stored in',
    ],
  ])("can't grade anything when the solution %s", (_, solution, message) => {
    expect(() => change(solution, solution)).toThrow(message);
  });
});
