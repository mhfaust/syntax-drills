`<T extends { id: number }>` takes any type that has at least that. Inside the function you can use
it, and the caller keeps the full type.

## Forms

```ts form
function f<T extends { id: number }>(item: T): T {}
function g<T extends string>(options: T[]): T {}
function h<T extends Named>(items: T[]): T[] {}
```

## Examples

```ts
function oldest<T extends { age: number }>(people: T[]): T {
  return people.reduce((a, b) => (b.age > a.age ? b : a));
}

const top = oldest([
  { name: 'Ana', age: 36 },
  { name: 'Ben', age: 41 },
]);
top.name; // → 'Ben'
oldest([{ name: 'Ana' }]); // error
```

```ts
function shorter<T extends { length: number }>(a: T, b: T): T {
  return a.length <= b.length ? a : b;
}

shorter('kiwi', 'fig'); // → 'fig'
shorter([1, 2], [3]); // → [3]
shorter(1, 2); // error
```

```ts
function oneOf<T extends string>(options: T[]): T {
  return options[0];
}

const side: 'left' | 'right' = oneOf(['left', 'right']); // → 'left'
```

## Common slips

- Without a constraint, the compiler doesn't let you use any property of a `T`.
- If the parameter and result were `{ age: number }` instead of `T`, the caller would lose `name`.
- Here `extends` means "has at least", also for types that aren't classes.
- Return the item itself or a copy of it. A new `{ age: 1 }` isn't a `T`, which may have more.
