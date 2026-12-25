Text has methods for searching, cutting and changing it. They all give a new text and leave the
original alone.

## Forms

```js form
text.length;
text.trim();
text.toUpperCase();
text.includes(part);
text.slice(start, end);
text.replaceAll(old, replacement);
```

## Examples

```js
const word = 'lantern';
word.length; // → 7
word[0]; // → 'l'
word.toUpperCase(); // → 'LANTERN'
word.slice(0, 3); // → 'lan'
word.slice(-2); // → 'rn'
word.includes('ant'); // → true
word.startsWith('ant'); // → false
'  hi '.trim(); // → 'hi'
'a b c'.replaceAll(' ', '-'); // → 'a-b-c'
```

## Common slips

- `length` has no parentheses. The others need them.
- `word.trim()` alone changes nothing. Store the result.
- `replace` with a text only changes the first match. `replaceAll` changes every one.
- `slice(0, 3)` stops before position 3.
