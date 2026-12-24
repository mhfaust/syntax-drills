`SELECT` says which columns to show, and `FROM` says which table they come from.

`books`

| title   | genre   | price | copies |
| ------- | ------- | ----: | -----: |
| Harbor  | mystery |  12.5 |      4 |
| Lantern | mystery |     9 |     10 |
| Orbit   | science |    20 |      3 |

## Forms

```sql form
SELECT column_1, column_2
FROM table_name;

SELECT *
FROM table_name;

SELECT expression AS new_name
FROM table_name;

SELECT DISTINCT column_1
FROM table_name;
```

## Examples

```sql
SELECT title, price
FROM books;
-- → Harbor | 12.5
-- → Lantern | 9
-- → Orbit | 20
```

Calculate a column, and name it with `AS`:

```sql
SELECT title, price * copies AS total
FROM books;
-- → Harbor | 50
-- → Lantern | 90
-- → Orbit | 60
```

Show each value once:

```sql
SELECT DISTINCT genre
FROM books;
-- → mystery
-- → science
```

## Common slips

- There is no comma after the last column: `SELECT title, price FROM`, not `price, FROM`.
- A missing comma doesn't always give an error. `SELECT title price` shows one column, `title`,
  renamed to `price`.
- `DISTINCT` applies to the whole row, not only the first column after it.
- The rows can come back in any order unless you add `ORDER BY`.
