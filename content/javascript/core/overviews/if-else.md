`if` runs a block when its condition is true. `else if` and `else` cover the other cases.

## Forms

```js form
if (condition) {
  statement;
} else if (otherCondition) {
  statement;
} else {
  statement;
}
```

## Examples

```js
const score = 12;
if (score > 20) {
  console.log('great');
} else if (score > 10) {
  console.log('good');
} else {
  console.log('low');
}
// → good
score === 12; // → true
score !== 12; // → false
score > 5 && score < 10; // → false
score < 5 || score > 10; // → true
!(score > 10); // → false
```

## Common slips

- Compare with `===`. `==` converts types first, so `0 == ''` is true, and it gets flagged.
- A single `=` assigns: `if (x = 5)` changes `x`.
- `day === 'Sat' || 'Sun'` is always true. Write the comparison twice.
- These count as false: `false`, `0`, `''`, `null`, `undefined` and `NaN`. An empty array counts
  as true.
