A join matches rows from two tables. `ON` says which rows belong together. `JOIN` keeps only the
rows that match, and `LEFT JOIN` also keeps rows of the first table that match nothing.

`authors`

|  id | name |
| --: | ---- |
|   1 | Ana  |
|   2 | Ben  |
|   3 | Chen |

`books`

|  id | title   | author_id |
| --: | ------- | --------: |
|   1 | Harbor  |         1 |
|   2 | Lantern |         1 |
|   3 | Orbit   |         2 |
|   4 | Willow  |      NULL |

## Forms

```sql form
SELECT a.column_1, b.column_2
FROM table_a a
JOIN table_b b ON b.a_id = a.id;

SELECT a.column_1, b.column_2
FROM table_a a
LEFT JOIN table_b b ON b.a_id = a.id;
```

## Examples

Only matches. Chen has no book and Willow has no author, so both are left out:

```sql
SELECT a.name, b.title
FROM authors a
JOIN books b ON b.author_id = a.id
ORDER BY b.title;
-- → Ana | Harbor
-- → Ana | Lantern
-- → Ben | Orbit
```

Every author. Where nothing matches, the columns of `books` are `NULL`:

```sql
SELECT a.name, b.title
FROM authors a
LEFT JOIN books b ON b.author_id = a.id
ORDER BY a.name, b.title;
-- → Ana | Harbor
-- → Ana | Lantern
-- → Ben | Orbit
-- → Chen | NULL
```

Only authors without a book:

```sql
SELECT a.name
FROM authors a
LEFT JOIN books b ON b.author_id = a.id
WHERE b.id IS NULL;
-- → Chen
```

## Common slips

- Without `ON`, every row is paired with every other row. Most databases reject that, but SQLite
  allows it.
- When both tables have a column with the same name, say which one you mean: `a.id`, not `id`.
- `a` and `b` are aliases, short names given after the table's name. Once a table has one, use it
  instead of the full name.
- To count matches after a `LEFT JOIN`, count a column of the second table: `COUNT(b.id)`.
  `COUNT(*)` gives 1 for a row that matched nothing.
- A condition on the second table in `WHERE` drops the unmatched rows, because `NULL` is never
  equal to anything. Put it in `ON` to keep them.
