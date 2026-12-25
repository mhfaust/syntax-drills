`UPDATE` changes values in rows that are already there. `SET` says what to change, and `WHERE` in
which rows.

`books`

| title   | genre   | price | copies |
| ------- | ------- | ----: | -----: |
| Harbor  | mystery |    12 |      4 |
| Lantern | mystery |     9 |   NULL |
| Orbit   | science |    20 |      0 |

## Forms

```sql form
UPDATE table_name
SET column_1 = 'text'
WHERE column_2 = 10;

UPDATE table_name
SET column_1 = column_1 + 1, column_2 = NULL
WHERE column_3 IS NULL;
```

## Examples

Each example starts from the table above. The `SELECT` shows the table afterwards:

```sql
UPDATE books
SET price = 10
WHERE title = 'Harbor';
SELECT title, price FROM books ORDER BY title;
-- → Harbor | 10
-- → Lantern | 9
-- → Orbit | 20
```

The new value can use the old one:

```sql
UPDATE books
SET price = price + 1
WHERE genre = 'mystery';
SELECT title, price FROM books ORDER BY title;
-- → Harbor | 13
-- → Lantern | 10
-- → Orbit | 20
```

Several columns, with commas between them:

```sql
UPDATE books
SET genre = 'space', copies = 5
WHERE title = 'Orbit';
SELECT title, genre, copies FROM books ORDER BY title;
-- → Harbor | mystery | 4
-- → Lantern | mystery | NULL
-- → Orbit | space | 5
```

## Common slips

- Without `WHERE`, every row changes. To be safe, run a `SELECT` with the same `WHERE` first.
- Separate columns with a comma. `SET genre = 'space' AND copies = 5` is one condition, and its result
  goes in `genre`. Some databases reject it.
- In `SET`, `= NULL` makes a value missing. In `WHERE`, you still need `IS NULL`.
- `NULL` plus 1 is still `NULL`. Use `COALESCE(copies, 0) + 1` to start from 0.
- There is no `FROM` or `TABLE` after `UPDATE`, only the table's name.
