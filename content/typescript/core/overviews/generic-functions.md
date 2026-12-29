A type parameter stands for a type that isn't known yet. Each call fills it in, usually from what is
passed.

## Forms

```ts form
function f<T>(item: T): T {}
function g<T>(items: T[]): T | undefined {}
const h = <T>(item: T): T[] => [item];
function k<T, U>(item: T, change: (item: T) => U): U {}
f<string>(value);
```

## Examples

```ts
function middle<T>(items: T[]): T {
  return items[Math.floor(items.length / 2)];
}

const word: string = middle(['a', 'b', 'c']); // → 'b'
const number: number = middle([4, 5, 6]); // → 5
const wrong: string = middle([4, 5, 6]); // error
```

```ts
function apply<T, U>(item: T, change: (item: T) => U): U {
  return change(item);
}

const size: number = apply('plum', (text) => text.length); // → 4
```

```ts
const seen = new Set<string>();
seen.add('kiwi');
seen.add(5); // error
seen.size; // → 1
```

## Common slips

- `<T>` goes after the function's name. In an arrow function, it goes before the parentheses.
- Declare `T` before using it, or the compiler can't find it.
- `any` also takes everything, but then the result can be used as anything, and mistakes get through.
- With `unknown` instead of `T`, the caller loses the type of what comes back.
- A `T` that's only used once does nothing. It should link one type to another.
