`test ? a : b` gives `a` when the test is true and `b` when it isn't. It's a value, so it can go
anywhere a value can.

## Forms

```js form
const result = condition ? valueIfTrue : valueIfFalse;
```

## Examples

```js
const count = 1;
const word = count === 1 ? 'item' : 'items'; // → 'item'
const size = count > 10 ? 'big' : 'small'; // → 'small'
`${count} ${count === 1 ? 'cat' : 'cats'}`; // → '1 cat'
Math.max(count, 5); // → 5
```

## Common slips

- Both parts are needed. For only one case, use `if`.
- `if` is a statement, so `const x = if (...)` doesn't work.
- `done ? true : false` is just `done`, if `done` is already true or false.
- One inside another gets hard to read. Use `if` / `else if` then.
