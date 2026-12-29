A function that returns `value is string` tells the compiler what its answer means: if it returns
`true`, the value is text.

## Forms

```ts form
function isText(value: unknown): value is string {}
function isDog(pet: Dog | Cat): pet is Dog {}
if (isText(value)) {
}
items.filter(isText);
```

## Examples

```ts
type Dog = { bark: string };
type Cat = { meow: string };

function isDog(pet: Dog | Cat): pet is Dog {
  return 'bark' in pet;
}

function sound(pet: Dog | Cat): string {
  return isDog(pet) ? pet.bark : pet.meow;
}

sound({ bark: 'Woof' }); // → 'Woof'
```

```ts
function isNumber(value: unknown): value is number {
  return typeof value === 'number';
}

const mixed = [1, 'a', 2];
const numbers: number[] = mixed.filter(isNumber); // → [1, 2]
```

```ts
function isLong(value: unknown): boolean {
  return typeof value === 'string' && value.length > 3;
}

const value: unknown = 'kiwi';
if (isLong(value)) {
  value.length; // error
}
```

## Common slips

- The name before `is` is the parameter's: `value is string` goes with `value: unknown`.
- With `boolean` as the return type, the compiler learns nothing about the value.
- The function still has to return `true` or `false`.
- The compiler doesn't check that your test is right, so a wrong one leads to wrong types.
- `false` means that it is not that type. Don't add other conditions, such as a length.
