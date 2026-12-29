`unknown` takes any value, like `any`, but you can't do anything with it until you check what it is.

## Forms

```ts form
function f(value: unknown): string {}
const data: unknown = JSON.parse(text);
if (typeof value === 'string') {
}
if (value instanceof Error) {
}
if (typeof value === 'object' && value !== null && 'name' in value) {
}
```

## Examples

```ts
function describe(value: unknown): string {
  value.trim(); // error
  if (typeof value === 'string') {
    return value.trim();
  }
  return 'not text';
}

describe(' kiwi '); // → 'kiwi'
describe(5); // → 'not text'
```

```ts
function explain(error: unknown): string {
  error.message; // error
  return error instanceof Error ? error.message : String(error);
}

explain(new Error('Offline')); // → 'Offline'
explain(404); // → '404'
```

```ts
function idOf(value: unknown): number | null {
  if (typeof value === 'object' && value !== null && 'id' in value) {
    return typeof value.id === 'number' ? value.id : null;
  }
  return null;
}

idOf({ id: 7 }); // → 7
idOf({ id: 'a' }); // → null
idOf(null); // → null
```

## Common slips

- `typeof null` is `'object'` too, so check for `null` before using `in`.
- A property found with `in` is `unknown` itself. Check that as well.
- What `catch` gives is `unknown`, since anything can be thrown.
- `JSON.parse` gives `any`, which turns checking off. Store it as `unknown` to turn it back on.
