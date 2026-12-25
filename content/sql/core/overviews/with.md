`WITH` gives a query a name, so the main query can use its result like a table. It does the same job
as a subquery in `FROM`, but reads from top to bottom.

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
WITH new_name AS (
  SELECT column_1, column_2
  FROM table_name
)
SELECT column_1
FROM new_name;

WITH first_name AS (
  SELECT column_1 FROM table_name
),
second_name AS (
  SELECT column_1 FROM first_name
)
SELECT column_1
FROM second_name;
```

## Examples

```sql
WITH counts AS (
  SELECT author_id, COUNT(*) AS n
  FROM books
  GROUP BY author_id
)
SELECT a.name, c.n
FROM authors a
JOIN counts c ON c.author_id = a.id
ORDER BY a.name;
-- → Ana | 2
-- → Ben | 1
```

Unlike a subquery, it can be used more than once:

```sql
WITH counts AS (
  SELECT author_id, COUNT(*) AS n
  FROM books
  WHERE author_id IS NOT NULL
  GROUP BY author_id
)
SELECT author_id
FROM counts
WHERE n > (SELECT AVG(n) FROM counts);
-- → 1
```

## Common slips

- The main query comes right after the closing `)`, with no comma or `;` between them.
- Several named queries share one `WITH`, with commas between them.
- Give calculated columns a name with `AS`, so the main query can use them.
- The name only exists in this one query. It isn't saved.
