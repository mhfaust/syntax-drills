`Record<string, number>` is an object with a number under any name. With a list of names instead of
`string`, it must have exactly those.

## Forms

```ts form
const counts: Record<string, number> = {};
type Hours = Record<'sat' | 'sun', number>;
type Scores = {
  [name: string]: number;
};
```

## Examples

```ts
const stock: Record<string, number> = { kiwi: 3 };
stock['plum'] = 5;
stock['fig'] = 'many'; // error
Object.keys(stock); // → ['kiwi', 'plum']
```

```ts
type Day = 'sat' | 'sun';

const hours: Record<Day, number> = { sat: 5, sun: 3 };
const missing: Record<Day, number> = { sat: 5 }; // error
hours.mon; // error
hours.sun; // → 3
```

```ts
const nicknames: Record<string, string | undefined> = { Ana: 'Ace' };
nicknames['Ben'].length; // error
nicknames['Ben'] ?? 'none'; // → 'none'
```

## Common slips

- `const counts = {}` has no names at all, so adding one is an error. Give it a type.
- `Record<string, number>` says that every name has a number. For one that isn't there, you still get
  `undefined`, so add `| undefined` or use `??`.
- The name in `[name: string]` is only a label. It can be any word.
- For names that come and go, a `Map<string, number>` is often better.
