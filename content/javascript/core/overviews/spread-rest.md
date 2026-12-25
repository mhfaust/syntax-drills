`...` in a list or call spreads items out. In a pattern or parameter list, it gathers the ones that
are left.

## Forms

```js form
const all = [...first, ...second];
const copy = { ...object, key: newValue };
call(...items);
function name(...items) {}
const { key, ...others } = object;
const [start, ...rest] = array;
```

## Examples

```js
const nums = [3, 9, 4];
const more = [...nums, 7]; // → [3, 9, 4, 7]
Math.max(...nums); // → 9
const user = { name: 'Ana', city: 'Rome' };
const moved = { ...user, city: 'Oslo' }; // → { name: 'Ana', city: 'Oslo' }
const { name, ...others } = user;
console.log(others); // → { city: 'Rome' }
const [first, ...rest] = nums;
console.log(rest); // → [9, 4]
```

```js
function count(...items) {
  return items.length;
}

count('a', 'b'); // → 2
```

## Common slips

- Later properties win: `{ ...user, city }` changes the city, and `{ city, ...user }` doesn't.
- `[nums, 7]` puts the whole array inside. `[...nums, 7]` puts its items in.
- `Math.max(nums)` is `NaN`, since it wants separate numbers.
- Copies are one level deep. Objects inside are still shared.
- A rest parameter must come last.
