An object keeps values under names, called properties or keys.

## Forms

```js form
const object = { key: value, other: value };
object.key;
object[variable];
object.key = value;
'key' in object;
delete object.key;
const short = { name, age };
```

## Examples

```js
const user = { name: 'Ana', age: 36 };
user.name; // → 'Ana'
user.age += 1; // → 37
user.city = 'Rome'; // → 'Rome'
user.email; // → undefined
'email' in user; // → false
delete user.age; // → true
console.log(user); // → { name: 'Ana', city: 'Rome' }
```

```js
const key = 'mug';
const stock = { mug: 3 };
stock[key]; // → 3
const lamp = 2;
const more = { lamp, [key]: 5 }; // → { lamp: 2, mug: 5 }
```

## Common slips

- `stock.key` looks for a property called `key`. Use `stock[key]` when the name is in a variable.
- Inside the braces it's `name: value`, with commas between.
- A missing property gives `undefined`, but reading something from that is an error.
- Keys are text, so `{ 1: 'a' }` has the key `'1'`.
- A second name for an object isn't a copy. Changing one changes both.
