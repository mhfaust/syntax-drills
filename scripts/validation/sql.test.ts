import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { checkOverviews, checkStructure, checkTemplates, type Report } from './sharedChecks';
import { sqlValidator } from './sql';
import type { LanguageValidator } from './validator';
import { loadSqlPack } from '@/languages/sql/sqlContent';

/* Good content must get through SQL's checks, and each kind of mistake must be reported. */

const template = {
  id: 'orders-per-customer',
  skills: ['join'],
  data: 'customers-and-orders',
  prompt: "Show every customer's `name` and how many orders they have, including none.",
  solution:
    'SELECT c.name, COUNT(o.id)\nFROM customers c\n«LEFT JOIN» orders o ON o.customer_id = c.id\nGROUP BY c.name',
  traps: [
    'SELECT c.name, COUNT(*) FROM customers c LEFT JOIN orders o ON o.customer_id = c.id GROUP BY c.name',
  ],
};

const CARD = `A join matches rows.

\`customers\`

| id | name | city |
|---:|------|------|
| 1 | Ana | Oslo |
| 2 | Ben | NULL |

\`orders\`:

| customer_id | total |
|---:|---:|
| 1 | 20 |
| 1 | 35.5 |

## Forms

\`\`\`sql form
SELECT columns
FROM left_table
JOIN right_table ON condition;
\`\`\`

## Examples
`;
const EXAMPLE = `SELECT name, total
FROM customers
LEFT JOIN orders ON customer_id = id
ORDER BY name, total;
-- → Ana | 20
-- → Ana | 35.5
-- → Ben | NULL

SELECT name FROM customers WHERE city = NULL;
-- → (no rows)`;

const files = (templates: object[], overview: string) => [
  {
    path: 'skills.yaml',
    text: 'pack: sql/core\nversion: 1\nskills: [{ id: join, name: JOIN, group: Joins, summary: Match rows. }]',
  },
  { path: 'templates/join.yaml', text: JSON.stringify(templates) },
  { path: 'overviews/join.md', text: overview },
];
const card = (code: string) => `${CARD}\n\`\`\`sql\n${code}\n\`\`\`\n`;

let base: LanguageValidator;
beforeAll(async () => {
  const root = path.resolve(import.meta.dirname, '../..');
  base = await sqlValidator(root, files([template], card(EXAMPLE)));
}, 30_000);

const withContent = (templates: object[], overview = '') => ({
  ...base,
  content: loadSqlPack(files(templates, overview)),
});

async function templateErrors(change: object): Promise<string[]> {
  const report: Report = { errors: [], warnings: [] };
  await checkTemplates(withContent([{ ...template, ...change }]), report);
  return report.errors;
}

async function cardErrors(overview: string): Promise<string[]> {
  const report: Report = { errors: [], warnings: [] };
  await checkOverviews(withContent([template], overview), report);
  return report.errors;
}

it('lets good content through', async () => {
  const report: Report = { errors: [], warnings: [] };
  checkStructure(base, files([template], card(EXAMPLE)), report);
  await checkTemplates(base, report);
  expect(await checkOverviews(base, report)).toBe(2);
  expect(report).toEqual({
    errors: [],
    warnings: ['sql/join has only one single-skill template'],
  });
});

describe('templates', () => {
  it.each([
    [
      'a trap that is a right answer',
      { traps: [template.solution.replace(/[«»]/g, '')] },
      'trap passes',
    ],
    [
      'a trap that only fails for some seeds',
      { solution: '«SELECT id» FROM orders', traps: ['SELECT id FROM orders WHERE total > 8'] },
      'trap passes',
    ],
    ['a trap that cannot run', { traps: ['SELECT nme FROM customers'] }, "trap doesn't run"],
    [
      'a trap with an unknown placeholder',
      { traps: ['SELECT {{nope}}'] },
      "not in this template's data",
    ],
    [
      'a solution that depends on stored order',
      { solution: '«SELECT id» FROM orders LIMIT 2', traps: [] },
      'order rows are stored in',
    ],
    [
      'a solution without blanks',
      { solution: 'SELECT name FROM customers', traps: [] },
      'no marked blanks',
    ],
  ])('reports %s', async (_, change, message) => {
    expect((await templateErrors(change)).join('\n')).toContain(message);
  });

  it('fills in the placeholders of a trap', async () => {
    const solution = 'SELECT id FROM customers WHERE «name = {{name!r}}»';
    expect(
      await templateErrors({
        solution,
        traps: ['SELECT id FROM customers WHERE name <> {{name!r}}'],
      }),
    ).toEqual([]);
  });
});

describe('overview cards', () => {
  it('starts every example from the tables on the card', async () => {
    const code = `DELETE FROM customers WHERE id = 1;
SELECT name FROM customers;
-- → Ben

UPDATE customers SET city = 'Rome' WHERE city IS NULL;
SELECT name, city FROM customers ORDER BY name;
-- → Ana | Oslo
-- → Ben | Rome`;
    expect(await cardErrors(card(code))).toEqual([]);
  });

  it.each([
    [
      'a wrong value',
      'SELECT name FROM customers WHERE id = 1;\n-- → Ben',
      'shows Ben but gives Ana',
    ],
    ['a missing row', 'SELECT name FROM customers;\n-- → Ana', 'shows Ana but gives Ana; Ben'],
    [
      'rows in another order',
      'SELECT name FROM customers;\n-- → Ben\n-- → Ana',
      'but gives Ana; Ben',
    ],
    [
      'rows where there are none',
      'SELECT id FROM customers WHERE id > 5;\n-- → 6',
      'gives (no rows)',
    ],
    [
      'a wrong table after a change',
      'DELETE FROM customers WHERE id = 1;\nSELECT name FROM customers;\n-- → Ana',
      'shows Ana but gives Ben',
    ],
    ['a change without a query after it', 'DELETE FROM orders;', 'needs a query'],
    [
      'a change that does nothing',
      'DELETE FROM orders WHERE total > 99;\nSELECT total FROM orders;',
      'matches no rows',
    ],
    ['a query that fails', 'SELECT nme FROM customers;', 'no column `nme`'],
    ['a result inside a query', 'SELECT name -- → Ana\nFROM customers;', 'after the query'],
    [
      'a LIMIT without ORDER BY',
      'SELECT name FROM customers LIMIT 1;\n-- → Ana',
      'order rows are stored in',
    ],
    [
      'a sort with ties',
      'SELECT total FROM orders ORDER BY customer_id;\n-- → 20\n-- → 35.5',
      'order rows are stored in',
    ],
  ])('reports %s', async (_, code, message) => {
    expect((await cardErrors(card(code))).join('\n')).toContain(message);
  });

  it('reports a form that does not parse, and a block in another language', async () => {
    expect((await cardErrors('```sql form\nSELECT columns FORM a_table\n```')).join()).toContain(
      "doesn't parse",
    );
    expect((await cardErrors('```python\nx = 1\n```')).join()).toContain('must be ```sql');
  });

  it('does not take an ORDER BY in parentheses for the order of the result', async () => {
    const code =
      'SELECT name FROM customers WHERE id IN (SELECT customer_id FROM orders ORDER BY total);\n-- → Ana';
    expect(await cardErrors(card(code))).toEqual([]);
  });
});
