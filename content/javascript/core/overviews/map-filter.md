`map` changes every item, and `filter` keeps some of them. Both give a new array.

## Forms

```js form
items.map((item) => newValue);
items.filter((item) => condition);
items.map((item, index) => newValue);
```

## Examples

```js
const scores = [7, 12, 3];
scores.map((n) => n * 10); // → [70, 120, 30]
scores.filter((n) => n > 5); // → [7, 12]
scores.map((n, i) => `${i}: ${n}`); // → ['0: 7', '1: 12', '2: 3']
['4', '5'].map(Number); // → [4, 5]
```

```js
const players = [
  { name: 'Ana', score: 12 },
  { name: 'Ben', score: 4 },
];
const winners = players.filter((p) => p.score > 10).map((p) => p.name); // → ['Ana']
```

## Common slips

- With braces, the function needs `return`. Without it, `map` gives a list of `undefined`.
- Filter first when the test needs something that `map` drops.
- The original array stays the same, so store the result.
- To only do something with each item, use a loop or `forEach`.
