A function takes parameters, does something with them, and hands back a value with `return`.

## Forms

```js form
function name(parameter, other = defaultValue) {
  return value;
}
```

## Examples

```js
function area(width, height = 1) {
  return width * height;
}

area(3, 5); // → 15
area(3); // → 3

function log(message) {
  console.log('> ' + message);
}

log('hi'); // → undefined
// → > hi
```

## Common slips

- Without `return`, a function gives `undefined`.
- A `return` with the value on the next line also gives `undefined`. Start the value on the same
  line.
- A default is used when the argument is missing or `undefined`, but not for `null` or `0`.
- `area` is the function itself. `area(3)` calls it.
- Leaving out an argument isn't an error. The parameter is just `undefined`.
