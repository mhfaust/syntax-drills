`as const` keeps the exact values in the type and makes everything `readonly`. `satisfies` checks a
value against a type, without replacing the more exact type it has.

## Forms

```ts form
const list = ['a', 'b'] as const;
const item = { name: 'a', size: 1 } as const;
const checked = { a: 1 } satisfies Record<string, number>;
const both = { a: 'x' } as const satisfies Record<string, string>;
```

## Examples

```ts
const sizes = ['small', 'large'] as const;
const first: 'small' = sizes[0]; // → 'small'
sizes.push('huge'); // error
```

```ts
const prices = { kiwi: 2, plum: 3 } satisfies Record<string, number>;
prices.kiwi; // → 2
prices.fig; // error

const wrong = { kiwi: 'two' } satisfies Record<string, number>; // error
```

```ts
const loose: Record<string, number> = { kiwi: 2 };
loose.fig; // → undefined
```

## Common slips

- `const` alone only protects the variable. What's inside the list or object can still change.
- `const x: Type = ...` replaces the exact type with `Type`. `satisfies` only checks.
- `as const` is safe, unlike `as Type`, which makes the compiler take your word for it.
- Together, `as const` comes first: `{ ... } as const satisfies Type`.
- Neither does anything when the code runs. `Object.freeze` does.
