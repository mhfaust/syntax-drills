`for` counts: it has a start, a condition to go on, and a step. `while` repeats as long as its
condition is true.

## Forms

```js form
for (let i = 0; i < count; i++) {
  statement;
}
while (condition) {
  statement;
}
```

## Examples

```js
for (let i = 1; i <= 3; i++) {
  console.log(i);
}
// → 1
// → 2
// → 3
let n = 5;
while (n < 30) {
  n *= 2;
}
console.log(n); // → 40
```

```js
for (const word of ['a', 'skip', 'b', 'stop', 'c']) {
  if (word === 'skip') {
    continue;
  }
  if (word === 'stop') {
    break;
  }
  console.log(word);
}
// → a
// → b
```

## Common slips

- The three parts are separated by semicolons, not commas.
- Use `let`, since a `const` can't count up.
- `<` stops before the number and `<=` includes it.
- A `while` whose condition never becomes false runs forever.
- To go through an array, `for...of` is simpler.
