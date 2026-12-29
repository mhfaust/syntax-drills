`?` after a property's name means that it may be left out. `readonly` before it means that it can't be
changed after the object is made.

## Forms

```ts form
type Name = {
  required: string;
  optional?: number;
  readonly fixed: string;
  readonly list: readonly string[];
};
function f(options?: { loud?: boolean }): void {}
```

## Examples

```ts
type User = { name: string; age?: number };

const ana: User = { name: 'Ana' };
const ben: User = { name: 'Ben', age: 36 };
ana.age + 1; // error
(ana.age ?? 0) + 1; // → 1
```

```ts
type Point = { readonly x: number; readonly y: number };

const point: Point = { x: 3, y: 5 };
point.x = 4; // error
const moved: Point = { ...point, x: 4 }; // → { x: 4, y: 5 }
```

```ts
type Cart = { readonly items: string[] };

const cart: Cart = { items: [] };
cart.items = ['kiwi']; // error
cart.items.push('plum'); // → 1
```

## Common slips

- `age?: number` may be left out. `age: number | undefined` has to be there, even if it's `undefined`.
- An optional property can be `undefined`, so deal with that before using it.
- `readonly items: string[]` still lets the list itself change. Write `readonly string[]` for that too.
- `readonly` is only checked by the compiler. `Object.freeze` stops changes while the code runs.
