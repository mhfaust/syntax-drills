`Order['address']` is the type of one property of another type. With `[number]` it's the type of a
list's items.

## Forms

```ts form
type Address = Order['address'];
type City = Order['address']['city'];
type Item = Order['items'][number];
type Size = (typeof sizes)[number];
type Value = (typeof codes)[keyof typeof codes];
function get<T, K extends keyof T>(item: T, key: K): T[K] {}
```

## Examples

```ts
type Order = { id: number; items: { name: string; count: number }[] };
type Item = Order['items'][number];

const item: Item = { name: 'kiwi', count: 3 };
const id: Order['id'] = 'a'; // error
```

```ts
const sizes = ['small', 'large'] as const;
type Size = (typeof sizes)[number];

const size: Size = 'large';
const wrong: Size = 'huge'; // error
sizes.includes(size); // → true
```

```ts
function pluck<T, K extends keyof T>(items: T[], key: K): T[K][] {
  return items.map((item) => item[key]);
}

const people = [
  { name: 'Ana', age: 36 },
  { name: 'Ben', age: 41 },
];
const ages: number[] = pluck(people, 'age'); // → [36, 41]
pluck(people, 'city'); // error
```

## Common slips

- Types only use brackets: `Order['address']`, not `Order.address`.
- `typeof sizes` needs parentheses before `[number]`.
- Without `as const`, `(typeof sizes)[number]` is only `string`.
- `T[keyof T]` is any of the properties' types. With `K extends keyof T`, `T[K]` is the one you asked for.
