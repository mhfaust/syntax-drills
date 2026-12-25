A function takes values in parentheses and returns a new one for each row. It works anywhere a
column does, and doesn't change the table.

`books`

| title   | price | pages | chapters |
| ------- | ----: | ----: | -------: |
| Harbor  | 12.37 |   250 |       12 |
| Lantern |  9.52 |    90 |        4 |
| Orbit   | 20.18 |   301 |       10 |

## Forms

```sql form
SELECT UPPER(column_1), LOWER(column_1), LENGTH(column_1)
FROM table_name;

SELECT SUBSTR(column_1, 1, 3)
FROM table_name;

SELECT ROUND(column_1, 2)
FROM table_name;

SELECT column_1 * 1.0 / column_2
FROM table_name;
```

## Examples

```sql
SELECT UPPER(title), LOWER(title), LENGTH(title)
FROM books;
-- → HARBOR | harbor | 6
-- → LANTERN | lantern | 7
-- → ORBIT | orbit | 5
```

`SUBSTR` takes the text, where to start, and how many characters. The first character is number 1:

```sql
SELECT SUBSTR(title, 1, 3), SUBSTR(title, 2, 1)
FROM books;
-- → Har | a
-- → Lan | a
-- → Orb | r
```

`ROUND` takes the number of decimals to keep:

```sql
SELECT title, ROUND(price, 1)
FROM books;
-- → Harbor | 12.4
-- → Lantern | 9.5
-- → Orbit | 20.2
```

Dividing two integers drops the decimals. Make one of them a decimal first:

```sql
SELECT title, pages / chapters, ROUND(pages * 1.0 / chapters, 1)
FROM books;
-- → Harbor | 20 | 20.8
-- → Lantern | 22 | 22.5
-- → Orbit | 30 | 30.1
```

## Common slips

- `(pages / chapters) * 1.0` is too late, since the decimals are already gone.
- `CAST(pages AS REAL) / chapters` also keeps the decimals.
- MySQL and Oracle keep the decimals when dividing integers. PostgreSQL, SQL Server and SQLite don't.
- Names differ between databases. SQL Server has `LEN` and `SUBSTRING` instead of `LENGTH` and
  `SUBSTR`.
