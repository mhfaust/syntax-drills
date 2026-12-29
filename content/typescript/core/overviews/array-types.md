`string[]` is a list in which every item is text. Put `readonly` before it for a list that can't be
changed.

## Forms

```ts form
const items: string[] = [];
const grid: number[][] = [];
function f(items: number[]): string[] {}
function g(items: readonly string[]): void {}
function h(...items: number[]): void {}
const same: Array<string> = [];
```

## Examples

```ts
const scores: number[] = [];
scores.push(7);
scores.push('8'); // error
scores; // → [7]
```

```ts
function longest(words: readonly string[]): number {
  return Math.max(...words.map((word) => word.length));
}

const fixed: readonly string[] = ['kiwi', 'banana'];
longest(fixed); // → 6
fixed.push('plum'); // error
```

```ts
function sum(...numbers: number[]): number {
  return numbers.reduce((total, n) => total + n, 0);
}

sum(1, 2, 3); // → 6
sum(1, 'a'); // error
```

## Common slips

- An empty list needs a type, or the compiler doesn't know what goes in.
- `[string]` is not a list of texts, but a list with exactly one. Write `string[]`.
- A `readonly` list can't be passed where `string[]` is asked for. The other way around is fine.
- `items[9]` has the type of an item, even if the list is shorter.
