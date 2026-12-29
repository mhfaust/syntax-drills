A value can be a type: `'left'` is the type of only that text. Joined with `|`, such types list
everything that is allowed.

## Forms

```ts form
type Side = 'left' | 'right';
type Digit = 0 | 1;
let side: Side = 'left';
function f(side: 'left' | 'right'): Side {}
```

## Examples

```ts
type Size = 'small' | 'large';

function price(size: Size): number {
  return size === 'small' ? 3 : 5;
}

price('large'); // → 5
price('huge'); // error
```

```ts
type Size = 'small' | 'large';

let size: Size = 'small';
size = 'large';
size = 'medium'; // error

const text: string = 'small';
const other: Size = text; // error
```

```ts
function coin(): 0 | 1 {
  return Math.random() < 0.5 ? 0 : 1;
}

const wrong: 5 | 6 = coin(); // error
```

## Common slips

- Quotes matter: `'left'` is one text, while `left` would be a type with that name.
- A `string` can't be passed as a `Size`, since it could be any text.
- `let size = 'small'` has the type `string`. Write `let size: Size` to keep it to the list.
- Comparing with a text that isn't in the list is an error, which finds typing mistakes.
