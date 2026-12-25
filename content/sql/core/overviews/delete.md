`DELETE FROM` removes whole rows from a table. `WHERE` says which ones.

`books`

| title   | genre   | price | copies |
| ------- | ------- | ----: | -----: |
| Harbor  | mystery |    12 |      4 |
| Lantern | mystery |     9 |   NULL |
| Orbit   | science |    20 |      0 |

## Forms

```sql form
DELETE FROM table_name
WHERE column_1 = 'text';

DELETE FROM table_name
WHERE column_1 IS NULL OR column_2 < 10;

DELETE FROM table_name
WHERE column_1 IN (SELECT column_1 FROM other_table);
```

## Examples

Each example starts from the table above. The `SELECT` shows what is left:

```sql
DELETE FROM books
WHERE genre = 'mystery';
SELECT title FROM books;
-- → Orbit

DELETE FROM books
WHERE copies IS NULL;
SELECT title FROM books ORDER BY title;
-- → Harbor
-- → Orbit
```

A subquery can choose the rows, here the books that cost less than the average of 13.67:

```sql
DELETE FROM books
WHERE price < (SELECT AVG(price) FROM books);
SELECT title FROM books;
-- → Orbit
```

## Common slips

- Without `WHERE`, every row goes. To be safe, run a `SELECT` with the same `WHERE` first.
- It's `DELETE FROM`, not `DELETE * FROM`. It always removes whole rows.
- To clear one value and keep the row, use `UPDATE` and set it to `NULL`.
- `WHERE copies < 5` keeps the rows where `copies` is missing.
- The table itself stays, even when it's empty. `DROP TABLE` removes it.
