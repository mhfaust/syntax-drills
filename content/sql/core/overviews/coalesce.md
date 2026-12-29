`COALESCE` returns the first of its values that isn't `NULL`.

`books`

| title   | subtitle    | series | copies |
| ------- | ----------- | ------ | -----: |
| Harbor  | A Sea Story | Coast  |      4 |
| Lantern | NULL        | Coast  |   NULL |
| Orbit   | NULL        | NULL   |      0 |

## Forms

```sql form
SELECT COALESCE(column_1, 'default')
FROM table_name;

SELECT COALESCE(column_1, column_2, 'default')
FROM table_name;
```

## Examples

A default for a missing value:

```sql
SELECT title, COALESCE(copies, 0)
FROM books;
-- → Harbor | 4
-- → Lantern | 0
-- → Orbit | 0
```

Several choices, tried from left to right:

```sql
SELECT title, COALESCE(subtitle, series, 'nothing')
FROM books;
-- → Harbor | A Sea Story
-- → Lantern | Coast
-- → Orbit | nothing
```

## Common slips

- Calculating with `NULL` gives `NULL`. Replace it first: `COALESCE(copies, 0) + 1`, not
  `COALESCE(copies + 1, 0)`.
- The default goes last. `COALESCE('none', subtitle)` is always `'none'`.
- An empty text, `''`, isn't missing, so `COALESCE` keeps it. `NULLIF`, the next skill, takes care of that.
- `SUM` of no rows is `NULL`, not 0. Write `COALESCE(SUM(copies), 0)`.
