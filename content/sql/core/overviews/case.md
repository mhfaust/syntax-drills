`CASE` gives each row a value that depends on a condition. It works anywhere a column does.

`books`

| title   | genre   | price | copies |
| ------- | ------- | ----: | -----: |
| Harbor  | mystery |    12 |      4 |
| Lantern | mystery |     9 |   NULL |
| Orbit   | science |    20 |      0 |

## Forms

```sql form
SELECT
  CASE
    WHEN condition_1 THEN value_1
    WHEN condition_2 THEN value_2
    ELSE value_3
  END AS new_name
FROM table_name;

SELECT CASE column_1 WHEN 1 THEN 'one' WHEN 2 THEN 'two' ELSE 'many' END
FROM table_name;
```

## Examples

The first condition that is true decides:

```sql
SELECT title,
  CASE
    WHEN copies IS NULL THEN 'unknown'
    WHEN copies = 0 THEN 'sold out'
    ELSE 'in stock'
  END AS status
FROM books;
-- → Harbor | in stock
-- → Lantern | unknown
-- → Orbit | sold out
```

Inside `SUM`, it counts only some of the rows in each group:

```sql
SELECT genre, SUM(CASE WHEN price > 10 THEN 1 ELSE 0 END) AS over_ten
FROM books
GROUP BY genre
ORDER BY genre;
-- → mystery | 1
-- → science | 1
```

## Common slips

- Every `CASE` needs an `END`.
- Without `ELSE`, a row that matches nothing gets `NULL`.
- `CASE copies WHEN NULL` never matches, because nothing equals `NULL`. Write
  `CASE WHEN copies IS NULL`.
- Order matters: put the narrower condition first.
- `COUNT` counts every value that isn't `NULL`, so `COUNT(CASE ... ELSE 0 END)` counts every row.
  Use `SUM`, or leave out the `ELSE`.
