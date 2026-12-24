`WHERE` keeps the rows for which a condition is true. A missing value is `NULL`, and needs
`IS NULL`.

`books`

| title   | genre   | price | sequel    |
| ------- | ------- | ----: | --------- |
| Harbor  | mystery |  12.5 | Harbor II |
| Lantern | mystery |     9 | NULL      |
| Orbit   | science |    20 | NULL      |
| Willow  | poetry  |     7 | Willow II |

## Forms

```sql form
SELECT column_1
FROM table_name
WHERE column_2 = 'text';

SELECT column_1
FROM table_name
WHERE column_2 > 10 AND column_3 <> 'text';

SELECT column_1
FROM table_name
WHERE column_2 IN ('one', 'two');

SELECT column_1
FROM table_name
WHERE column_2 IS NULL OR column_3 IS NOT NULL;
```

## Examples

```sql
SELECT title FROM books WHERE price > 9;
-- → Harbor
-- → Orbit

SELECT title FROM books WHERE genre = 'mystery' AND price < 10;
-- → Lantern

SELECT title FROM books WHERE genre IN ('science', 'poetry');
-- → Orbit
-- → Willow

SELECT title FROM books WHERE sequel IS NULL;
-- → Lantern
-- → Orbit
```

`NULL` isn't equal to anything, and isn't different from anything either:

```sql
SELECT title FROM books WHERE sequel = NULL;
-- → (no rows)

SELECT title FROM books WHERE sequel <> 'Harbor II';
-- → Willow
```

## Common slips

- Text goes in **single** quotes. Double quotes are for column names.
- Equals is `=`, not `==`. Not equal is `<>`.
- Repeat the column on both sides of `OR`: `genre = 'science' OR genre = 'poetry'`. `IN` is
  shorter.
- `AND` binds tighter than `OR`. Use parentheses when you mix them.
- You can't use a name from `SELECT ... AS` in `WHERE`. SQLite allows it, but most databases
  don't.
