An arrow function is a short function, often passed straight to another one. Without braces, it
returns its expression.

## Forms

```js form
const one = (x) => expression;
const two = (x, y) => expression;
const none = () => expression;
const block = (x) => {
  statement;
  return value;
};
const object = (x) => ({ key: x });
```

## Examples

```js
const double = (n) => n * 2;
double(4); // → 8
const add = (a, b) => a + b;
add(2, 3); // → 5
const pair = (x, y) => ({ x, y });
pair(1, 2); // → { x: 1, y: 2 }
['a', 'b'].forEach((letter) => console.log(letter)); // → undefined
// → a
// → b
```

## Common slips

- With braces you need `return`. `(n) => { n * 2 }` gives `undefined`.
- To return an object, put parentheses around it: `() => ({ a: 1 })`.
- Pass the function, not its result: `forEach(show)`, not `forEach(show())`.
- Arrow functions have no `this` of their own, so don't use them for methods.
