Every parameter needs a type. The type after the parentheses is what the function returns.

## Forms

```ts form
function f(a: string, b: number): string {}
function g(a: string): void {}
function h(a: string, b?: number): string {}
function i(a: string, b = 1): string {}
const j = (a: string): number => value;
```

## Examples

```ts
function initials(first: string, last: string): string {
  return first[0] + last[0];
}

initials('Ana', 'Lopez'); // → 'AL'
initials('Ana'); // error
initials('Ana', 5); // error
```

```ts
function price(amount: number, currency?: string): string {
  return `${amount} ${currency ?? 'EUR'}`;
}

price(5); // → '5 EUR'
price(5, 'USD'); // → '5 USD'
```

```ts
const isEven = (n: number): boolean => n % 2 === 0;

isEven(4); // → true
```

## Common slips

- A parameter without a type is an error, since it could be anything.
- `void` means that nothing useful comes back.
- An optional parameter, `b?: number`, can be `undefined` inside the function.
- Optional parameters come after the required ones.
- An arrow function's return type goes before the arrow: `(n: number): boolean => ...`.
