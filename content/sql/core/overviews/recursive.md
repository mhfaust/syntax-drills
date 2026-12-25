`WITH RECURSIVE` names a query that uses its own result. The part before `UNION ALL` gives the first
rows. The part after it runs again on the rows it just added, until it adds none.

`parts`

|  id | name   | part_of |
| --: | ------ | ------: |
|   1 | bike   |    NULL |
|   2 | wheel  |       1 |
|   3 | spoke  |       2 |
|   4 | saddle |       1 |

## Forms

```sql form
WITH RECURSIVE numbers(n) AS (
  SELECT 1
  UNION ALL
  SELECT n + 1 FROM numbers WHERE n < 10
)
SELECT n
FROM numbers;

WITH RECURSIVE tree AS (
  SELECT id, name FROM table_name WHERE parent_id IS NULL
  UNION ALL
  SELECT child.id, child.name
  FROM table_name child
  JOIN tree ON child.parent_id = tree.id
)
SELECT name
FROM tree;
```

## Examples

Counting needs no table. `numbers(n)` names the column:

```sql
WITH RECURSIVE numbers(n) AS (
  SELECT 1
  UNION ALL
  SELECT n + 1 FROM numbers WHERE n < 4
)
SELECT n
FROM numbers;
-- → 1
-- → 2
-- → 3
-- → 4
```

Everything in the bike, however deep, with its depth:

```sql
WITH RECURSIVE tree AS (
  SELECT id, name, 1 AS depth FROM parts WHERE name = 'bike'
  UNION ALL
  SELECT p.id, p.name, t.depth + 1
  FROM parts p
  JOIN tree t ON p.part_of = t.id
)
SELECT name, depth
FROM tree
ORDER BY depth, name;
-- → bike | 1
-- → saddle | 2
-- → wheel | 2
-- → spoke | 3
```

To go up instead, turn the join around. Each step finds the row that the last one is part of:

```sql
WITH RECURSIVE above AS (
  SELECT id, name, part_of FROM parts WHERE name = 'spoke'
  UNION ALL
  SELECT p.id, p.name, p.part_of
  FROM parts p
  JOIN above a ON p.id = a.part_of
)
SELECT name
FROM above
ORDER BY id;
-- → bike
-- → wheel
-- → spoke
```

## Common slips

- Without a `WHERE` that ends it, counting never stops.
- `WHERE n < 4` checks the row before, so the last number is 4. `n <= 4` goes on to 5.
- Both parts need the same number of columns, in the same order.
- The first rows are part of the result. Filter them out in the main query if you don't want them.
- SQL Server and Oracle leave out the word `RECURSIVE`.
