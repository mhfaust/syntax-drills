An object type lists the properties an object has, and the type of each.

## Forms

```ts form
type Name = {
  property: string;
  other: number;
};
const item: Name = { property: value, other: value };
function f(item: Name): string {}
function g(item: { property: string }): void {}
type List = Name[];
```

## Examples

```ts
type User = {
  name: string;
  age: number;
};

const ana: User = { name: 'Ana', age: 36 };
ana.age += 1; // → 37
ana.age = 'old'; // error
const ben: User = { name: 'Ben' }; // error
```

```ts
type Order = { id: number; address: { city: string } };

function cityOf(order: Order): string {
  return order.address.city;
}

cityOf({ id: 1, address: { city: 'Rome' } }); // → 'Rome'
cityOf({ id: 1 }); // error
```

## Common slips

- `type` needs a `=`: `type User = { ... };`.
- Inside a type, a property is followed by its type, not a value: `name: string`.
- The types are `string`, `number` and `boolean` in lower case, not `String`.
- Types are gone when the code runs. They can't be logged, or checked with `typeof`.
- An object written in place can't have properties the type doesn't list.
