`for...of` goes through the items of an array one by one. It also works on text, sets and maps.

## Forms

```js form
for (const item of items) {
  statement;
}
for (const [index, item] of items.entries()) {
  statement;
}
```

## Examples

```js
const names = ['Ana', 'Ben'];
for (const name of names) {
  console.log(name);
}
// → Ana
// → Ben
for (const [i, name] of names.entries()) {
  console.log(i, name);
}
// → 0 Ana
// → 1 Ben
```

```js
let total = 0;
for (const n of [3, 4, 5]) {
  total += n;
}
console.log(total); // → 12
```

## Common slips

- `of` gives the items. `in` gives the indexes, as text, so don't use it on arrays.
- Declare the variable: `for (const name of names)`.
- A counter that only reads `names[i]` gets flagged. Loop over the items instead.
- A plain object can't be looped over like this. Use `Object.entries(object)`.
