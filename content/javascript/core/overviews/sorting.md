`sort` takes a compare function: negative puts `a` first, positive puts `b` first. It changes the
array, and `toSorted` gives a new one.

## Forms

```js form
numbers.sort((a, b) => a - b);
numbers.sort((a, b) => b - a);
items.sort((a, b) => a.key - b.key);
items.sort((a, b) => a.name.localeCompare(b.name));
const sorted = numbers.toSorted((a, b) => a - b);
```

## Examples

```js
const sizes = [10, 9, 100];
sizes.toSorted((a, b) => a - b); // → [9, 10, 100]
sizes.toSorted((a, b) => b - a); // → [100, 10, 9]
sizes.toSorted(); // → [10, 100, 9]
['pear', 'fig'].toSorted(); // → ['fig', 'pear']
```

```js
const users = [
  { name: 'Eli', age: 40 },
  { name: 'Ana', age: 36 },
];
users.sort((a, b) => a.age - b.age);
users[0].name; // → 'Ana'
users.sort((a, b) => b.name.localeCompare(a.name));
users[0].name; // → 'Eli'
```

## Common slips

- Without a compare function, numbers are sorted as text, so 100 comes before 9.
- Return a number. `(a, b) => a > b` doesn't sort properly.
- `a - b` only works for numbers. Use `localeCompare` for text.
- `sort` changes the original array. Use `toSorted` to keep it.
