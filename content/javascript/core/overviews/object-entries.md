A plain object can't be looped over directly. `Object.keys`, `values` and `entries` turn it into an
array first.

## Forms

```js form
Object.keys(object);
Object.values(object);
for (const [key, value] of Object.entries(object)) {
  statement;
}
Object.fromEntries(pairs);
```

## Examples

```js
const stock = { mug: 3, lamp: 4 };
Object.keys(stock); // → ['mug', 'lamp']
Object.values(stock); // → [3, 4]
Object.entries(stock); // → [['mug', 3], ['lamp', 4]]
for (const [item, count] of Object.entries(stock)) {
  console.log(item, count);
}
// → mug 3
// → lamp 4
Object.fromEntries([
  ['a', 1],
  ['b', 2],
]); // → { a: 1, b: 2 }
Object.keys(stock).length; // → 2
```

## Common slips

- It's `Object.keys(stock)`, not `stock.keys()`.
- `for (const x of stock)` is an error: **not iterable**.
- Each entry is a pair, so unpack it with `[key, value]`.
- Keys come back as text, even if you wrote them as numbers.
- An object has no `length`. Count its keys.
