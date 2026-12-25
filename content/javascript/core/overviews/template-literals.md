Text between backticks can hold values: anything inside `${ }` is worked out and put in.

## Forms

```js form
`text ${expression} text`;
```

## Examples

```js
const name = 'Ana';
const price = 4.5;
`Hello, ${name}!`; // → 'Hello, Ana!'
`${name.length} letters`; // → '3 letters'
`$${price.toFixed(2)}`; // → '$4.50'
console.log(`first
second`);
// → first
// → second
```

## Common slips

- It only works with backticks. `'Hello, ${name}'` in quotes keeps the `${name}` as it is.
- `$` goes before the brace: `${name}`, not `{name}`.
- An object shows as `[object Object]`. Use `JSON.stringify` to see what's in it.
