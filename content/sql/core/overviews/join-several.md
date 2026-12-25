Each `JOIN` adds one more table to the result so far. A table can also be joined to itself, with a
different alias for each copy.

`readers`

|  id | name | invited_by |
| --: | ---- | ---------: |
|   1 | Ana  |       NULL |
|   2 | Ben  |          1 |
|   3 | Chen |          1 |

`books`

|  id | title   |
| --: | ------- |
|   1 | Harbor  |
|   2 | Lantern |

`loans`

| reader_id | book_id | days |
| --------: | ------: | ---: |
|         1 |       2 |   14 |
|         2 |       1 |    7 |
|         2 |       2 |   21 |

## Forms

```sql form
SELECT a.column_1, c.column_2
FROM table_a a
JOIN table_b b ON b.a_id = a.id
JOIN table_c c ON b.c_id = c.id;

SELECT x.column_1, y.column_1
FROM table_name x
JOIN table_name y ON x.other_id = y.id;
```

## Examples

`loans` links the other two tables, so start there and join each one:

```sql
SELECT r.name, b.title
FROM loans l
JOIN readers r ON l.reader_id = r.id
JOIN books b ON l.book_id = b.id
ORDER BY r.name, b.title;
-- → Ana | Lantern
-- → Ben | Harbor
-- → Ben | Lantern
```

Join `readers` to itself to find who invited each reader. Read `r` as the reader and `i` as the one
who invited them:

```sql
SELECT r.name, i.name
FROM readers r
JOIN readers i ON r.invited_by = i.id
ORDER BY r.name;
-- → Ben | Ana
-- → Chen | Ana
```

## Common slips

- Every `JOIN` needs its own `ON`.
- Joining to itself, a table needs two aliases, and every column needs one in front.
- `ON r.id = i.invited_by` is the other way round: it finds who each reader invited.
- A row is repeated for each match. Use `DISTINCT` to show each reader once.
- `JOIN` leaves out readers nobody invited. Use `LEFT JOIN` to keep them.
