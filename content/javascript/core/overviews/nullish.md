`?.` stops and gives `undefined` when the value before it is missing. `??` gives a fallback for
`null` or `undefined`.

## Forms

```js form
object?.key;
object?.[variable];
object.method?.();
value ?? fallback;
object.key ??= fallback;
```

## Examples

```js
const user = { name: 'Ana', age: 0 };
user.address?.city; // → undefined
user.address?.city ?? 'unknown'; // → 'unknown'
user.age ?? 18; // → 0
user.age || 18; // → 18
user.save?.(); // → undefined
user.role ??= 'guest'; // → 'guest'
user.role ??= 'admin'; // → 'guest'
```

## Common slips

- `||` also replaces `0`, `''` and `false`. `??` keeps them.
- The `?.` goes after what may be missing: `user.address?.city`, not `user?.address.city`.
- Mixing `??` with `||` or `&&` needs parentheses.
- You can't assign to `a?.b`.
