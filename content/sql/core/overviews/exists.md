`EXISTS` is true if a subquery finds at least one row, and `NOT EXISTS` if it finds none. The subquery
usually looks for rows that belong to the outer row.

`authors`

|  id | name |
| --: | ---- |
|   1 | Ana  |
|   2 | Ben  |
|   3 | Chen |

`books`

| title   | author_id | price |
| ------- | --------: | ----: |
| Harbor  |         1 |    12 |
| Lantern |         1 |     9 |
| Orbit   |         2 |    20 |
| Willow  |      NULL |     7 |

## Forms

```sql form
SELECT a.column_1
FROM table_a a
WHERE EXISTS (
  SELECT 1 FROM table_b b WHERE b.a_id = a.id
);

SELECT a.column_1
FROM table_a a
WHERE NOT EXISTS (
  SELECT 1 FROM table_b b WHERE b.a_id = a.id
);
```

## Examples

Authors with a book. Ana has two, but is shown once:

```sql
SELECT a.name
FROM authors a
WHERE EXISTS (
  SELECT 1 FROM books b WHERE b.author_id = a.id
);
-- → Ana
-- → Ben
```

Authors without one:

```sql
SELECT a.name
FROM authors a
WHERE NOT EXISTS (
  SELECT 1 FROM books b WHERE b.author_id = a.id
);
-- → Chen
```

The subquery can have more conditions:

```sql
SELECT a.name
FROM authors a
WHERE EXISTS (
  SELECT 1 FROM books b WHERE b.author_id = a.id AND b.price > 15
);
-- → Ben
```

## Common slips

- Connect the subquery to the outer row. `EXISTS (SELECT 1 FROM books)` is true for every author as
  soon as there is any book.
- Nothing goes between `WHERE` and `EXISTS`: not `WHERE id EXISTS`.
- What the subquery selects doesn't matter, only whether it finds a row. `SELECT 1` is a habit.
- `NOT IN` finds nothing if its list has a `NULL`, as `author_id` does here. `NOT EXISTS` doesn't have
  that problem.
