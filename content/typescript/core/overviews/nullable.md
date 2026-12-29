`string | null` is text or nothing. The compiler won't let you use it as text until you deal with the
case where it's missing.

## Forms

```ts form
let name: string | null = null;
function f(id: number): string | undefined {}
if (name === null) {
}
name?.length;
name ?? other;
```

## Examples

```ts
function initial(name: string | null): string {
  if (name === null) {
    return '?';
  }
  return name[0].toUpperCase();
}

initial('ana'); // → 'A'
initial(null); // → '?'
initial(undefined); // error
```

```ts
const words = ['kiwi', 'plum'];
const long = words.find((word) => word.length > 5);
long.toUpperCase(); // error
long?.toUpperCase() ?? 'none'; // → 'none'
```

```ts
let winner: string | null = null;
winner = 'Ana';
winner.length; // → 3
winner = 5; // error
```

## Common slips

- `null` and `undefined` are different types. `string | null` doesn't allow `undefined`.
- `find`, `at`, `pop` and `Map`'s `get` can all give `undefined`.
- `if (name)` also skips the empty text `''`. Compare with `null` if that is a fine value.
- `name!` only quiets the compiler. The code still fails if there is nothing.
