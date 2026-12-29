A function's type looks like an arrow function: the parameters, an arrow, and the type of what comes
back.

## Forms

```ts form
type Change = (n: number) => number;
function f(action: () => void): void {}
function g(test: (item: string) => boolean): string {}
function h(step: number): (n: number) => number {}
type Button = {
  onClick: (count: number) => void;
};
```

## Examples

```ts
function keep(words: string[], test: (word: string) => boolean): string[] {
  return words.filter(test);
}

keep(['fig', 'banana'], (word) => word.length > 3); // → ['banana']
keep(['fig'], (word) => word.length); // error
```

```ts
type Change = (n: number) => number;

const double: Change = (n) => n * 2;
double(5); // → 10
double('5'); // error
```

```ts
function repeat(times: number, action: (round: number) => void): void {
  for (let i = 1; i <= times; i++) {
    action(i);
  }
}

const rounds: number[] = [];
repeat(2, (round) => rounds.push(round));
rounds; // → [1, 2]
```

## Common slips

- In a type, what comes back goes after `=>`. After a function's own parentheses, it goes after `:`.
- The parameters need names: `(n: number) => number`. The names don't have to match.
- `test: boolean` would be the result of the function, not the function.
- A function that ignores some parameters is fine: `() => {}` fits `(round: number) => void`.
- Don't use the type `Function`. It allows any call, and says nothing about the result.
