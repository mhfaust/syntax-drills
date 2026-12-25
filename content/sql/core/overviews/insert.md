`INSERT INTO` adds rows to a table. Name the columns, then give their values in the same order.

`books`

| title   | price | copies |
| ------- | ----: | -----: |
| Harbor  |    12 |      4 |
| Lantern |     9 |      2 |

`old_books`

| title  | price |
| ------ | ----: |
| Orbit  |     5 |
| Willow |     3 |

## Forms

```sql form
INSERT INTO table_name (column_1, column_2)
VALUES ('text', 10);

INSERT INTO table_name (column_1, column_2)
VALUES
  ('one', 1),
  ('two', 2);

INSERT INTO table_name (column_1, column_2)
SELECT column_1, column_2
FROM other_table;
```

## Examples

Each example starts from the tables above. The `SELECT` shows the table afterwards:

```sql
INSERT INTO books (title, price, copies)
VALUES ('Meadow', 15, 6);
SELECT * FROM books ORDER BY title;
-- → Harbor | 12 | 4
-- → Lantern | 9 | 2
-- → Meadow | 15 | 6
```

Several rows at once. A column you leave out is `NULL`, unless the table has a default for it:

```sql
INSERT INTO books (title, price)
VALUES
  ('Meadow', 15),
  ('Quartz', 8);
SELECT * FROM books ORDER BY title;
-- → Harbor | 12 | 4
-- → Lantern | 9 | 2
-- → Meadow | 15 | NULL
-- → Quartz | 8 | NULL
```

The rows can come from a query, which takes the place of `VALUES`:

```sql
INSERT INTO books (title, price)
SELECT title, price
FROM old_books
WHERE price > 4;
SELECT * FROM books ORDER BY title;
-- → Harbor | 12 | 4
-- → Lantern | 9 | 2
-- → Orbit | 5 | NULL
```

## Common slips

- Values go by position, not by name. Swapping two columns of the same type gives no error.
- Without a list of columns, you need a value for every column, in the table's order.
- Each row has its own parentheses, with commas between the rows.
- `NULL` has no quotes. `'NULL'` is a text.
- `VALUES` and `SELECT` don't go together. Use one or the other.
