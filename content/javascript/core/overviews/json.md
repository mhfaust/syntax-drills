JSON is a text format for data. `JSON.stringify` turns a value into text, and `JSON.parse` turns it
back.

## Forms

```js form
JSON.stringify(value);
JSON.stringify(value, null, 2);
JSON.parse(text);
```

## Examples

```js
const user = { name: 'Ana', tags: ['a', 'b'] };
JSON.stringify(user); // → '{"name":"Ana","tags":["a","b"]}'
JSON.parse('{"age": 36}').age; // → 36
JSON.parse('[1, 2]'); // → [1, 2]
JSON.stringify({ a: undefined, b: null }); // → '{"b":null}'
console.log(JSON.stringify({ a: 1 }, null, 2));
// → {
// →   "a": 1
// → }
```

## Common slips

- JSON needs double quotes around keys and text. `JSON.parse("{'a': 1}")` is an error.
- `JSON.parse` throws an error for bad text, so catch it when the text comes from elsewhere.
- Functions and `undefined` are left out, and a `Date` becomes text.
- `stringify` gives text. You can't read `.name` from it.
