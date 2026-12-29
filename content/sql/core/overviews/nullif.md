`NULLIF` returns `NULL` if its two values are equal, and the first one if they aren't. Use it to turn
a value that means "nothing", such as `''` or 0, into a real `NULL`.

`people`

| name | nickname | miles | gallons |
| ---- | -------- | ----: | ------: |
| Ana  | Bo       | 300.0 |      10 |
| Ben  |          | 120.0 |       0 |
| Chen | NULL     | 200.0 |       8 |

## Forms

```sql form
SELECT NULLIF(column_1, '')
FROM table_name;

SELECT column_1 / NULLIF(column_2, 0)
FROM table_name;

SELECT COALESCE(NULLIF(column_1, ''), column_2)
FROM table_name;
```

## Examples

Dividing by 0 is an error in most databases. Dividing by `NULL` gives `NULL`:

```sql
SELECT name, miles / NULLIF(gallons, 0)
FROM people;
-- → Ana | 30.0
-- → Ben | NULL
-- → Chen | 25.0
```

## With COALESCE

`COALESCE` only skips `NULL`, so it keeps an empty text. `NULLIF` first turns the empty text into
something `COALESCE` will skip:

```sql
SELECT COALESCE(NULLIF(nickname, ''), name)
FROM people;
-- → Bo
-- → Ben
-- → Chen
```

Read it from the inside out: an empty text counts as missing, and if it's missing, use the name.

| `nickname` | `NULLIF(nickname, '')` | `COALESCE(NULLIF(nickname, ''), name)` |
| ---------- | ---------------------- | -------------------------------------- |
| `'Bo'`     | `'Bo'`                 | `'Bo'`                                 |
| `''`       | `NULL`                 | `name`                                 |
| `NULL`     | `NULL`                 | `name`                                 |

## Common slips

- The column goes first. `NULLIF('', nickname)` gives `''` when they differ, not the nickname.
- `NULLIF` makes a `NULL`, and `COALESCE` replaces one. To replace an empty text, you need both.
