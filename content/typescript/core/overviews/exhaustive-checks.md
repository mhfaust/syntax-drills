`never` is the type of something that can't happen. After every case is dealt with, that's what is
left, so putting the rest in a `never` gives an error as soon as a case is missing.

## Forms

```ts form
switch (value) {
  default: {
    const missed: never = value;
  }
}
value satisfies never;
function fail(message: string): never {}
function assertNever(value: never): never {}
```

## Examples

```ts
type Size = 'small' | 'medium' | 'large';

function price(size: Size): number {
  switch (size) {
    case 'small':
      return 3;
    case 'medium':
      return 4;
    default: {
      const missed: never = size; // error
      return 0;
    }
  }
}

price('medium'); // → 4
```

```ts
type Side = 'left' | 'right';

function opposite(side: Side): Side {
  switch (side) {
    case 'left':
      return 'right';
    case 'right':
      return 'left';
    default:
      throw new Error(side satisfies never);
  }
}

opposite('left'); // → 'right'
```

```ts
function fail(message: string): never {
  throw new Error(message);
}

const age: number = 36 > 0 ? 36 : fail('No age'); // → 36
```

## Common slips

- `never` isn't `void`. A `void` function comes back without a value, and a `never` function doesn't come
  back.
- Without the check, a plain `default` hides the case you forgot.
- The check works on what you switched on. For objects, that's the object after checking its `kind`.
- Data from outside can still have other values when the code runs, so throw an error there.
