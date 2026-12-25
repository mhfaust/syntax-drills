`const` names a value that stays the same. Use `let` only when the name gets a new value later.

## Forms

```js form
const name = value;
let other = value;
other = newValue;
other += amount;
```

## Examples

```js
const limit = 10;
let total = 0;
total += limit; // → 10
total = total * 2; // → 20
Number('42') + 1; // → 43
String(42); // → '42'
typeof limit; // → 'number'
```

## Common slips

- Giving a `const` a new value is an error: **assignment to constant variable**.
- `const` only fixes the name. An array or object in a `const` can still be changed.
- `'4' + 1` is `'41'`, because `+` with text joins. Convert with `Number` first.
- Each name can be declared once per block. To change it, leave out `let`.
- `var` is the old way. It ignores blocks, so it gets flagged.
