`ORDER BY` sorts the result, lowest first unless you say `DESC`. `LIMIT` keeps only the first rows.

`books`

| title   | genre   | price |
| ------- | ------- | ----: |
| Harbor  | mystery |  12.5 |
| Lantern | mystery |     9 |
| Orbit   | science |    20 |
| Willow  | poetry  |     9 |

## Forms

```sql form
SELECT column_1
FROM table_name
ORDER BY column_1;

SELECT column_1
FROM table_name
ORDER BY column_1 DESC, column_2;

SELECT column_1
FROM table_name
WHERE condition
ORDER BY column_1
LIMIT 3;
```

## Examples

```sql
SELECT title
FROM books
ORDER BY title DESC;
-- → Willow
-- → Orbit
-- → Lantern
-- → Harbor
```

The second column decides between rows that are equal on the first:

```sql
SELECT price, title
FROM books
ORDER BY price, title;
-- → 9 | Lantern
-- → 9 | Willow
-- → 12.5 | Harbor
-- → 20 | Orbit
```

The most expensive book:

```sql
SELECT title
FROM books
ORDER BY price DESC
LIMIT 1;
-- → Orbit
```

## Common slips

- `DESC` applies only to the column right before it. To reverse both, write
  `ORDER BY price DESC, title DESC`.
- `ORDER BY` comes after `WHERE`, and `LIMIT` comes last.
- `LIMIT` without `ORDER BY` gives you some rows, but not any rows in particular.
- Rows that tie can come in either order. Add another column to settle it.
- Not every database has `LIMIT`. SQL Server uses `TOP`, for example.
