`switch` compares one value with several cases, and runs from the one that matches.

## Forms

```js form
switch (value) {
  case first:
    statement;
    break;
  case second:
  case third:
    statement;
    break;
  default:
    statement;
}
```

## Examples

```js
const light = 'amber';
switch (light) {
  case 'red':
    console.log('stop');
    break;
  case 'amber':
    console.log('wait');
    break;
  default:
    console.log('go');
}
// → wait
```

```js
function kind(day) {
  switch (day) {
    case 'Sat':
    case 'Sun':
      return 'rest';
    default:
      return 'work';
  }
}

kind('Sun'); // → 'rest'
kind('Mon'); // → 'work'
```

## Common slips

- Without `break`, the next case runs too. `return` also ends it.
- For several values, stack the cases. `case 'Sat' || 'Sun':` only matches `'Sat'`.
- Cases are compared with `===`, so `'1'` doesn't match `1`.
- `case` ends with a colon, and so does `default`.
