A type after a name says what it may hold. When a variable gets a value right away, the compiler can
usually work its type out, so an annotation matters most when there is no value yet.

## Forms

```ts form
let name: string = value;
const count: number = value;
let done: boolean;
```

## Examples

```ts
let city: string = 'Rome';
city = 'Oslo';
city = 5; // error
city; // → 'Oslo'
```

```ts
const count = 3; // TypeScript works out that this is a number
count.toUpperCase(); // error

let size: string;
if (count > 2) {
  size = 'large';
} else {
  size = 'small';
}
size; // → 'large'
```

```ts
const text = '{ "age": 36 }';
const age: number = JSON.parse(text).age; // → 36
age.trim(); // error
```

## Common slips

- The type goes after the name: `let age: number`, not `number age`.
- The types are `string`, `number` and `boolean` in lower case. `String` is something else.
- There is one type for all numbers. `int` and `float` don't exist.
- `JSON.parse` gives `any`, which isn't checked. An annotation there is a promise that you know better.
