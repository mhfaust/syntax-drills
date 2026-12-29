A tuple type gives each place in a list a type of its own, and fixes how many places there are.

## Forms

```ts form
type Pair = [string, number];
type Range = [start: number, end: number];
type Open = [number, number?];
const pair: [string, number] = [value, value];
function f(): [number, number] {}
const pairs: [string, number][] = [];
```

## Examples

```ts
const entry: [string, number] = ['kiwi', 3];
const [fruit, count] = entry;
fruit.toUpperCase(); // → 'KIWI'
count + 1; // → 4
entry[2]; // error
```

```ts
function split(total: number, size: number): [number, number] {
  return [Math.floor(total / size), total % size];
}

const [boxes, left] = split(17, 5);
boxes; // → 3
left; // → 2
```

```ts
type Size = [number, number, number?];

const flat: Size = [3, 5];
const deep: Size = [3, 5, 2];
const wrong: Size = [3]; // error
```

## Common slips

- Without a type, `['kiwi', 3]` is a list of `string | number`, in any order and of any length.
- `[string, number][]` is a list of pairs. `[string, number]` is one pair.
- `push` still works on a tuple. Use `readonly [string, number]` to prevent that.
