A `Map` looks up a value by its key. Unlike in an object, a key can be anything, and it keeps count
of its entries.

## Forms

```js form
const map = new Map();
map.set(key, value);
map.get(key);
map.has(key);
map.delete(key);
map.size;
for (const [key, value] of map) {
  statement;
}
```

## Examples

```js
const ages = new Map([['Ana', 36]]);
ages.set('Ben', 41); // → Map(2) { 'Ana' => 36, 'Ben' => 41 }
ages.get('Ana'); // → 36
ages.get('Eli'); // → undefined
ages.get('Eli') ?? 0; // → 0
ages.has('Ben'); // → true
ages.size; // → 2
for (const [name, age] of ages) {
  console.log(name, age);
}
// → Ana 36
// → Ben 41
```

## Common slips

- `map['key'] = value` doesn't add an entry. Use `set` and `get`.
- `new Map` takes pairs. For an object, use `new Map(Object.entries(object))`.
- It's `size`, not `length`.
- `JSON.stringify` gives `{}` for a map.
- Don't confuse it with the array method `map`.
