A window function works something out from several rows, but keeps every row. `GROUP BY` would turn
them into one. `OVER` says which rows to use, and in what order.

`books`

| title   | genre   | sold |
| ------- | ------- | ---: |
| Harbor  | mystery |   30 |
| Lantern | mystery |   50 |
| Orbit   | science |   50 |
| Willow  | science |   20 |

## Forms

```sql form
SELECT ROW_NUMBER() OVER (ORDER BY column_1)
FROM table_name;

SELECT SUM(column_1) OVER (PARTITION BY column_2)
FROM table_name;

SELECT RANK() OVER (PARTITION BY column_2 ORDER BY column_1 DESC)
FROM table_name;

SELECT LAG(column_1) OVER (ORDER BY column_2)
FROM table_name;
```

## Examples

`RANK` gives ties the same place and skips the next one. `DENSE_RANK` skips nothing, and
`ROW_NUMBER` never repeats a number:

```sql
SELECT title,
  RANK() OVER (ORDER BY sold DESC),
  DENSE_RANK() OVER (ORDER BY sold DESC),
  ROW_NUMBER() OVER (ORDER BY sold DESC, title)
FROM books
ORDER BY sold DESC, title;
-- → Lantern | 1 | 1 | 1
-- → Orbit | 1 | 1 | 2
-- → Harbor | 3 | 2 | 3
-- → Willow | 4 | 3 | 4
```

`PARTITION BY` starts again for each genre:

```sql
SELECT title, sold, SUM(sold) OVER (PARTITION BY genre) AS genre_total
FROM books
ORDER BY title;
-- → Harbor | 30 | 80
-- → Lantern | 50 | 80
-- → Orbit | 50 | 70
-- → Willow | 20 | 70
```

With `ORDER BY`, `SUM` adds up the rows so far. `LAG` looks at the row before, and `LEAD` at the row
after:

```sql
SELECT title, SUM(sold) OVER (ORDER BY title), LAG(sold) OVER (ORDER BY title)
FROM books
ORDER BY title;
-- → Harbor | 30 | NULL
-- → Lantern | 80 | 30
-- → Orbit | 130 | 50
-- → Willow | 150 | 50
```

The best seller in each genre. `WHERE` can't use a window function, so work it out first:

```sql
WITH ranked AS (
  SELECT title, ROW_NUMBER() OVER (PARTITION BY genre ORDER BY sold DESC) AS place
  FROM books
)
SELECT title
FROM ranked
WHERE place = 1
ORDER BY title;
-- → Lantern
-- → Orbit
```

## Common slips

- `ORDER BY` inside `OVER` sets the order for the calculation, not for the result. Add another at the
  end to sort the rows.
- `ORDER BY` inside `OVER` turns a total into a running total. Leave it out for the whole total.
- `ROW_NUMBER`, `RANK`, `LAG` and `LEAD` need the parentheses, and an `ORDER BY` in `OVER` to mean
  anything.
