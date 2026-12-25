Destructuring unpacks an object or array into variables, in one step. The left side looks like the
thing it takes apart.

## Forms

```js form
const { key, other } = object;
const { key: newName, missing = fallback } = object;
const [first, second] = array;
function name({ key, other }) {}
```

## Examples

```js
const user = { name: 'Ana', city: 'Rome' };
const { name, city } = user;
console.log(name, city); // → Ana Rome
const { city: home, role = 'guest' } = user;
console.log(home, role); // → Rome guest
const [first, , third] = ['a', 'b', 'c'];
console.log(first, third); // → a c
```

```js
const describe = ({ name, age }) => `${name} is ${age}`;
describe({ name: 'Ben', age: 41 }); // → 'Ben is 41'
let a = 1;
let b = 2;
[a, b] = [b, a]; // → [2, 1]
```

## Common slips

- Objects go by name and arrays by position.
- `{ city: home }` makes a variable `home`, not `city`.
- A property that isn't there gives `undefined`, unless you add a default with `=`.
- Unpacking `undefined` or `null` is an error.
- A line that starts with `[` needs a semicolon on the line before it.
