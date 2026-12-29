An interface describes an object, like an object type. `extends` adds to another one, and `&` combines
types.

## Forms

```ts form
interface Name {
  property: string;
  method(item: string): void;
}
interface More extends Name {
  other: number;
}
type Both = Name & More;
```

## Examples

```ts
interface Animal {
  name: string;
}
interface Dog extends Animal {
  breed: string;
}

const rex: Dog = { name: 'Rex', breed: 'poodle' };
const animal: Animal = rex;
animal.name; // → 'Rex'
animal.breed; // error
```

```ts
interface Counter {
  count: number;
  add(step: number): void;
}

const counter: Counter = {
  count: 0,
  add(step) {
    this.count += step;
  },
};
counter.add(3);
counter.count; // → 3
```

```ts
type HasId = { id: number };
type HasName = { name: string };
type User = HasId & HasName;

const ana: User = { id: 1, name: 'Ana' };
const ben: User = { id: 2 }; // error
```

## Common slips

- An interface has no `=`, unlike `type Name = { ... }`.
- `A & B` has everything from both. `A | B` is one or the other.
- An object doesn't have to mention the interface. Having the right properties is enough.
- Only `type` can name a union, such as `string | number`.
- Two interfaces with the same name are merged into one, instead of being an error.
