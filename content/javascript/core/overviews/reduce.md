`reduce` goes through an array with a running result, and gives the last one. The second argument is
the result to start from.

## Forms

```js form
items.reduce((result, item) => newResult, start);
```

## Examples

```js
[3, 4, 5].reduce((sum, n) => sum + n, 0); // → 12
[3, 4, 5].reduce((product, n) => product * n, 1); // → 60
[7, 12, 3].reduce((best, n) => Math.max(best, n), 0); // → 12
```

```js
const counts = ['a', 'b', 'a'].reduce((result, letter) => {
  result[letter] = (result[letter] ?? 0) + 1;
  return result;
}, {}); // → { a: 2, b: 1 }
```

## Common slips

- With braces, `return` the result each time. Otherwise the next step gets `undefined`.
- Always give a start. Without one, the first item is used, which goes wrong for objects and fails
  for an empty array.
- The running result comes first, then the item.
- If it's hard to read, a `for...of` loop is fine too.
