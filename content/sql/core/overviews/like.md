`LIKE` compares a text with a pattern. `%` stands for any number of characters, including none, and
`_` for exactly one.

`books`

| title        | code  |
| ------------ | ----- |
| Harbor       | M-7   |
| Harbor Night | M-12  |
| Old Harbor   | S-15  |
| Willow       | M-120 |

## Forms

```sql form
SELECT column_1
FROM table_name
WHERE column_1 LIKE 'start%';

SELECT column_1
FROM table_name
WHERE column_1 LIKE '%end';

SELECT column_1
FROM table_name
WHERE column_1 LIKE '%middle%';

SELECT column_1
FROM table_name
WHERE column_1 NOT LIKE '_x%';
```

## Examples

Titles that start with a word, end with it, or have it anywhere:

```sql
SELECT title FROM books WHERE title LIKE 'Harbor%';
-- → Harbor
-- → Harbor Night

SELECT title FROM books WHERE title LIKE '%Harbor';
-- → Harbor
-- → Old Harbor

SELECT title FROM books WHERE title LIKE '%Harbor%';
-- → Harbor
-- → Harbor Night
-- → Old Harbor
```

Two underscores match exactly two characters:

```sql
SELECT code FROM books WHERE code LIKE 'M-__';
-- → M-12
```

`NOT LIKE` keeps the rest:

```sql
SELECT title FROM books WHERE title NOT LIKE '%Harbor%';
-- → Willow
```

## Common slips

- `=` doesn't know about wildcards. `title = 'Harbor%'` looks for a real `%`.
- Without a wildcard, `LIKE 'Harbor'` only matches the whole text.
- Capital letters count here, as in PostgreSQL: `LIKE 'harbor%'` finds nothing. MySQL, SQL Server and
  SQLite usually ignore the difference.
- A missing value matches neither `LIKE` nor `NOT LIKE`.
