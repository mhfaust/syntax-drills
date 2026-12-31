`node:fs/promises` reads and writes files. Every function in it returns a promise, so `await` it.

## Forms

```js form
import { readFile, writeFile, appendFile } from 'node:fs/promises';

const text = await readFile(file, 'utf8');
await writeFile(file, text); // create, or replace what is there
await appendFile(file, text); // add to the end
```

Each has a version in `node:fs` that makes the whole program wait. That's fine in a short script, but not
in a server:

```js form
import { readFileSync } from 'node:fs';

const text = readFileSync(file, 'utf8'); // no await
```

## Examples

```js
import { readFile, writeFile, appendFile } from 'node:fs/promises';

await writeFile('log.txt', 'one\n');
await appendFile('log.txt', 'two\n');

const text = await readFile('log.txt', 'utf8'); // → 'one\ntwo\n'
text.split('\n'); // → ['one', 'two', '']
```

```js
import { readFile, writeFile } from 'node:fs/promises';

await writeFile('user.json', JSON.stringify({ name: 'Ana' }));
const user = JSON.parse(await readFile('user.json', 'utf8')); // → { name: 'Ana' }
```

A file that isn't there is an error, and its `code` says which:

```js
import { readFile } from 'node:fs/promises';

try {
  await readFile('missing.txt', 'utf8');
} catch (error) {
  console.log(error.code);
}
// → ENOENT
```

## In older code

Before promises, functions took a callback, which gets the error first and then the result. It still
works, so you'll meet it, but the exercises don't use it:

```js form
import { readFile } from 'node:fs';

readFile(file, 'utf8', (error, text) => {
  if (error) {
    throw error;
  }
  console.log(text);
});
```

## Common slips

- Without `'utf8'`, `readFile` gives a `Buffer` of bytes, not text.
- `writeFile` and `appendFile` don't add a line break. Write `\n` yourself.
- `writeFile` replaces the whole file. Use `appendFile` to add to it.
- `readFile` from `node:fs`, without `/promises`, is the callback version, so you can't `await` it.
- The last line usually ends in `\n`, so splitting on it leaves an empty text at the end.
