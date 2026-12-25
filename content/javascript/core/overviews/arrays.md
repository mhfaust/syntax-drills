An array holds items in order. The first one is at index 0.

## Forms

```js form
const items = [first, second];
items[index];
items.at(-1);
items.length;
items.push(item);
items.includes(item);
items.slice(start, end);
```

## Examples

```js
const tools = ['saw', 'drill', 'level'];
tools[0]; // → 'saw'
tools.at(-1); // → 'level'
tools.length; // → 3
tools.includes('drill'); // → true
tools.indexOf('level'); // → 2
tools.slice(1, 3); // → ['drill', 'level']
tools.push('clamp'); // → 4
tools[0] = 'axe'; // → 'axe'
console.log(tools); // → ['axe', 'drill', 'level', 'clamp']
```

## Common slips

- `tools[-1]` is `undefined`. Use `tools.at(-1)` for the last item.
- `push` gives the new length, not the array.
- `slice` copies a part. `splice` removes it from the array.
- An index past the end gives `undefined`, not an error.
- `===` between two arrays is only true for the very same array.
