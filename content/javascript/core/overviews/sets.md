A `Set` keeps each value once, and quickly tells whether it has one.

## Forms

```js form
const set = new Set(items);
set.add(item);
set.has(item);
set.delete(item);
set.size;
const items = [...set];
```

## Examples

```js
const seen = new Set(['a', 'b', 'a']); // → Set(2) { 'a', 'b' }
seen.add('c'); // → Set(3) { 'a', 'b', 'c' }
seen.has('b'); // → true
seen.delete('b'); // → true
seen.size; // → 2
[...seen]; // → ['a', 'c']
[...new Set([3, 1, 3])]; // → [3, 1]
```

## Common slips

- It's `size`, not `length`, and without parentheses.
- It needs `new`: `new Set()`.
- A set has no index, `map` or `filter`. Spread it into an array first.
- Two objects with the same content count as different values.
- `new Set('hello')` holds letters. For the whole word, use `new Set(['hello'])`.
