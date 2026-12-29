In a type, `typeof value` is the type of an existing value. `keyof Type` is a union of the names of its
properties.

## Forms

```ts form
type Settings = typeof defaults;
type Field = keyof User;
type Name = keyof typeof prices;
function f(name: keyof typeof prices): number {}
```

## Examples

```ts
const defaults = { color: 'red', size: 5 };
type Settings = typeof defaults;

const mine: Settings = { color: 'blue', size: 3 };
const wrong: Settings = { color: 'blue' }; // error
```

```ts
type User = { name: string; age: number };

function show(user: User, field: keyof User): string {
  return `${field}: ${user[field]}`;
}

show({ name: 'Ana', age: 36 }, 'age'); // → 'age: 36'
show({ name: 'Ana', age: 36 }, 'city'); // error
```

```ts
const prices = { kiwi: 2, plum: 3 };

function priceOf(fruit: keyof typeof prices): number {
  return prices[fruit];
}

priceOf('plum'); // → 3
priceOf('fig'); // error
```

## Common slips

- `keyof` needs a type. For a value, write `keyof typeof prices`.
- In normal code, `typeof value` still gives text such as `'object'`.
- `keyof` gives the names, not the values.
- `prices[name]` is an error if `name` is a plain `string`, since it could be anything.
- `Object.keys(prices)` gives a `string[]`, not a list of `keyof typeof prices`.
