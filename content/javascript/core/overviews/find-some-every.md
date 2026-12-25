These go through an array with a test. `find` gives the first item that passes, and `some` and
`every` answer yes or no.

## Forms

```js form
items.find((item) => condition);
items.findIndex((item) => condition);
items.some((item) => condition);
items.every((item) => condition);
```

## Examples

```js
const scores = [7, 12, 15];
scores.find((n) => n > 10); // → 12
scores.findIndex((n) => n > 10); // → 1
scores.some((n) => n > 14); // → true
scores.every((n) => n > 10); // → false
scores.find((n) => n > 99); // → undefined
scores.findIndex((n) => n > 99); // → -1
```

## Common slips

- `find` gives one item. `filter` gives an array, even for one match.
- `find` gives `undefined` when nothing matches, so check before reading a property.
- `findIndex` gives `-1` when nothing matches, which counts as true in an `if`.
- `every` is true for an empty array, and `some` is false.
- For a plain value, `includes(value)` is shorter than `some`.
