`throw` stops with an error. `catch` takes over when something in the `try` block throws, and
`finally` runs either way.

## Forms

```js form
throw new Error('message');
try {
  statement;
} catch (error) {
  statement(error.message);
} finally {
  statement;
}
```

## Examples

```js
function half(n) {
  if (n < 0) {
    throw new Error('negative');
  }
  return n / 2;
}

try {
  console.log(half(8));
  console.log(half(-1));
} catch (error) {
  console.log(error.name, error.message);
} finally {
  console.log('done');
}
// → 4
// → Error negative
// → done
```

## Common slips

- `try` needs a `catch`, a `finally` or both.
- Throw an `Error`, not plain text, so it has a message and says where it came from.
- `error` is an object. The text is in `error.message`.
- Variables declared inside `try` don't exist after it. Declare them before.
- If you don't need the error, leave it out: `catch { ... }`.
