A subquery is a query in parentheses inside another one. It can stand for a single value, a list of
values or a whole table.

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
SELECT column_1
FROM table_name
WHERE column_1 > (SELECT AVG(column_1) FROM table_name);

SELECT column_1
FROM table_a
WHERE id IN (SELECT a_id FROM table_b);

SELECT column_1
FROM (SELECT column_1 FROM table_name) new_name;
```

## Examples

A single value, here an average of 12:

```sql
SELECT title
FROM books
WHERE price > (SELECT AVG(price) FROM books);
-- → Orbit
```

A list of values. Each author is shown once, however many books they have:

```sql
SELECT name
FROM authors
WHERE id IN (SELECT author_id FROM books);
-- → Ana
-- → Ben
```

A table, which needs a name:

```sql
SELECT MAX(n)
FROM (
  SELECT COUNT(*) AS n
  FROM books
  GROUP BY author_id
) counts;
-- → 2
```

A subquery can use the outer row. This one runs again for each book, to compare it with others by
the same author:

```sql
SELECT b.title
FROM books b
WHERE b.price > (
  SELECT AVG(other.price)
  FROM books other
  WHERE other.author_id = b.author_id
);
-- → Harbor
```

## Common slips

- `WHERE price > AVG(price)` is an error. `WHERE` looks at one row at a time, so the average needs a
  query of its own.
- After `=` or `>`, the subquery must return one value. For several, use `IN`.
- `NOT IN` finds nothing if the list has a `NULL` in it, as `author_id` does here. Add
  `WHERE author_id IS NOT NULL` to the subquery.
