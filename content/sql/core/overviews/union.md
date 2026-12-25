`UNION` puts the rows of one query below the rows of another. `INTERSECT` keeps the rows that are in
both, and `EXCEPT` the rows that are only in the first.

`authors`

| name | city   |
| ---- | ------ |
| Ana  | Boston |
| Ben  | Miami  |

`editors`

| name | city   |
| ---- | ------ |
| Ben  | Boston |
| Eli  | Denver |

## Forms

```sql form
SELECT column_1 FROM table_a
UNION
SELECT column_1 FROM table_b;

SELECT column_1 FROM table_a
UNION ALL
SELECT column_1 FROM table_b;

SELECT column_1 FROM table_a
INTERSECT
SELECT column_1 FROM table_b;

SELECT column_1 FROM table_a
EXCEPT
SELECT column_1 FROM table_b;
```

## Examples

`UNION` drops repeats, and `UNION ALL` keeps them:

```sql
SELECT name FROM authors
UNION
SELECT name FROM editors
ORDER BY name;
-- → Ana
-- → Ben
-- → Eli

SELECT name FROM authors
UNION ALL
SELECT name FROM editors
ORDER BY name;
-- → Ana
-- → Ben
-- → Ben
-- → Eli
```

A fixed value can say where each row came from:

```sql
SELECT name, 'author' AS job FROM authors
UNION ALL
SELECT name, 'editor' FROM editors
ORDER BY name, job;
-- → Ana | author
-- → Ben | author
-- → Ben | editor
-- → Eli | editor
```

Cities in both tables, then cities with an author but no editor:

```sql
SELECT city FROM authors
INTERSECT
SELECT city FROM editors;
-- → Boston

SELECT city FROM authors
EXCEPT
SELECT city FROM editors;
-- → Miami
```

## Common slips

- Both queries need the same number of columns, in the same order.
- The column names come from the first query.
- `ORDER BY` goes once, at the very end, and sorts the whole result.
- `EXCEPT` depends on which query comes first.
- `INTERSECT` and `EXCEPT` drop repeats, like `UNION`.
