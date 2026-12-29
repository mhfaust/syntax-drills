Give each shape in a union the same property with a different fixed value, such as `kind`. Checking it
tells the compiler which shape it has.

## Forms

```ts form
type Shape = { kind: 'circle'; radius: number } | { kind: 'square'; side: number };
if (shape.kind === 'circle') {
}
switch (shape.kind) {
  case 'circle':
}
```

## Examples

```ts
type Pet = { kind: 'dog'; tricks: number } | { kind: 'fish'; tank: string };

function describe(pet: Pet): string {
  if (pet.kind === 'dog') {
    return `knows ${pet.tricks} tricks`;
  }
  return `lives in the ${pet.tank}`;
}

describe({ kind: 'dog', tricks: 3 }); // → 'knows 3 tricks'
describe({ kind: 'dog', tank: 'hall' }); // error
```

```ts
type Loaded = { ok: true; items: string[] } | { ok: false; error: string };

function count(result: Loaded): number {
  result.items; // error
  return result.ok ? result.items.length : 0;
}

count({ ok: true, items: ['a', 'b'] }); // → 2
count({ ok: false, error: 'Offline' }); // → 0
```

## Common slips

- The shared property needs a fixed value, such as `kind: 'dog'`. With `kind: string` a check tells the
  compiler nothing.
- One type with everything optional also allows mixes that make no sense, and tells you less after a
  check.
- Check the property on the object: `pet.kind === 'dog'`, not `typeof pet`.
- `true` and `false` work as fixed values too.
