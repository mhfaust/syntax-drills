`string | number` means one or the other. You can only use what both have, until you check which it is.
After the check, the compiler knows too.

## Forms

```ts form
function f(value: string | number) {}
function g(values: (string | number)[]) {}
if (typeof value === 'string') {
}
if (Array.isArray(value)) {
}
```

## Examples

```ts
function double(value: string | number): number {
  if (typeof value === 'string') {
    return value.length * 2;
  }
  return value * 2;
}

double('abc'); // → 6
double(5); // → 10
double(true); // error
```

```ts
function first(value: string | string[]): string {
  return Array.isArray(value) ? value[0] : value;
}

first('kiwi'); // → 'kiwi'
first(['plum', 'fig']); // → 'plum'
```

```ts
const values: (string | number)[] = ['a', 5];
values[1].toFixed(1); // error

let sum = 0;
for (const value of values) {
  if (typeof value === 'number') {
    sum += value;
  }
}
sum; // → 5
```

## Common slips

- `typeof` gives text, so compare it with `'string'`, in quotes.
- A list and `null` are both `'object'` to `typeof`. Use `Array.isArray(value)` and `value === null`.
- A list of either needs parentheses: `(string | number)[]`. Without them, only the numbers are in a list.
- `value as string` only quiets the compiler. The code still fails if it's wrong.
