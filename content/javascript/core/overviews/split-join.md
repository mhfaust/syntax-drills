`split` cuts text into an array, and `join` puts an array together into text.

## Forms

```js form
text.split(separator);
items.join(separator);
```

## Examples

```js
'red,green,blue'.split(','); // → ['red', 'green', 'blue']
'3 4 5'.split(' ').map(Number); // → [3, 4, 5]
'abc'.split(''); // → ['a', 'b', 'c']
['a', 'b'].join(' + '); // → 'a + b'
['a', 'b'].join(''); // → 'ab'
'a/b/c'.split('/').join('.'); // → 'a.b.c'
'abc'.split('').reverse().join(''); // → 'cba'
```

## Common slips

- `split` belongs to text and `join` to arrays.
- `join()` without a separator puts commas between, without spaces.
- `split()` without a separator gives an array with the whole text in it.
- The parts are text. Use `.map(Number)` to get numbers.
- The separator itself is left out of the parts.
