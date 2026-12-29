These built-in types make a new type out of another, so a change to the first one carries over.

## Forms

```ts form
type A = Partial<User>;
type B = Required<User>;
type C = Pick<User, 'name' | 'age'>;
type D = Omit<User, 'id'>;
type E = Exclude<Size, 'small'>;
type F = NonNullable<string | null>;
type G = ReturnType<typeof load>;
type H = Awaited<ReturnType<typeof loadLater>>;
```

## Examples

```ts
type User = { id: number; name: string; age: number };

function change(user: User, changes: Partial<User>): User {
  return { ...user, ...changes };
}

change({ id: 1, name: 'Ana', age: 36 }, { age: 37 }); // → { id: 1, name: 'Ana', age: 37 }
```

```ts
type User = { id: number; name: string; age: number };

const fresh: Omit<User, 'id'> = { name: 'Ana', age: 36 };
const label: Pick<User, 'id' | 'name'> = { id: 1, name: 'Ana' };
const wrong: Pick<User, 'id'> = { id: 1, name: 'Ana' }; // error
```

```ts
type Size = 'small' | 'medium' | 'large';
const big: Exclude<Size, 'small'> = 'large';

function load() {
  return { items: ['kiwi'], total: 1 };
}
const page: ReturnType<typeof load> = { items: [], total: 0 };
const bad: Exclude<Size, 'small'> = 'small'; // error
```

## Common slips

- `Pick` and `Omit` work on an object's properties. `Exclude` works on the parts of a union.
- Several names go in one union: `Pick<User, 'id' | 'name'>`.
- `Omit` doesn't check the names, so a typing mistake there goes unnoticed. `Pick` does.
- `ReturnType` needs a type, so write `typeof` before the function's name.
- For an `async` function, `ReturnType` is a promise. `Awaited` takes the value's type out of it.
