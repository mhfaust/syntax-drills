`GROUP BY` turns all the rows with the same value into one row. Aggregates such as `COUNT` and
`SUM` then work on each group. `HAVING` keeps only some of the groups.

`books`

| title   | genre   | price | pages |
| ------- | ------- | ----: | ----: |
| Harbor  | mystery |    12 |   310 |
| Lantern | mystery |     9 |  NULL |
| Orbit   | science |    20 |   280 |

## Forms

```sql form
SELECT column_1, COUNT(*)
FROM table_name
GROUP BY column_1;

SELECT column_1, SUM(column_2) AS new_name
FROM table_name
WHERE condition
GROUP BY column_1
HAVING COUNT(*) > 1;
```

The others are `AVG`, `MIN` and `MAX`.

## Examples

```sql
SELECT genre, COUNT(*), AVG(price)
FROM books
GROUP BY genre
ORDER BY genre;
-- → mystery | 2 | 10.5
-- → science | 1 | 20

SELECT genre
FROM books
GROUP BY genre
HAVING COUNT(*) > 1;
-- → mystery
```

`WHERE` drops rows before they are grouped:

```sql
SELECT genre, COUNT(*)
FROM books
WHERE price > 10
GROUP BY genre
ORDER BY genre;
-- → mystery | 1
-- → science | 1
```

Without `GROUP BY`, the whole table is one group:

```sql
SELECT COUNT(*), COUNT(pages), MAX(price)
FROM books;
-- → 3 | 2 | 20
```

## Common slips

- Every column in `SELECT` must be in `GROUP BY` or inside an aggregate. SQLite picks a value from
  any row instead of giving an error, so the answer looks fine but isn't reliable.
- `WHERE` can't use an aggregate. Use `HAVING` to filter on one.
- `COUNT(*)` counts rows. `COUNT(pages)` counts only the rows where `pages` isn't `NULL`.
- `SUM`, `AVG`, `MIN` and `MAX` skip `NULL` too.
