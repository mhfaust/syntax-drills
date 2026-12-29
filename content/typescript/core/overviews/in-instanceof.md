`'name' in item` checks whether an object has a property, and `item instanceof Class` whether a class
made it. The compiler learns from both.

## Forms

```ts form
if ('property' in value) {
}
if (value instanceof Date) {
}
if (value instanceof MyClass) {
}
```

## Examples

```ts
type Bird = { wings: number };
type Fish = { fins: number };

function limbs(animal: Bird | Fish): number {
  if ('wings' in animal) {
    return animal.wings;
  }
  return animal.fins;
}

limbs({ wings: 2 }); // → 2
limbs({ fins: 5 }); // → 5
```

```ts
function year(value: Date | string): string {
  if (value instanceof Date) {
    return String(value.getFullYear());
  }
  return value.slice(0, 4);
}

year(new Date(2024, 0, 31)); // → '2024'
year('1999-12-31'); // → '1999'
```

```ts
type User = { name: string };

function check(value: User): boolean {
  return value instanceof User; // error
}
```

## Common slips

- The property's name is text, so it goes in quotes: `'wings' in animal`.
- `instanceof` needs a class. A `type` or `interface` is gone when the code runs.
- `in` needs an object. On text or a number it's an error.
- If several shapes have the property, `in` only rules out the others.
- `typeof` gives `'object'` for a `Date`, so it can't tell one from other objects.
