`readFile` holds a whole file in memory. For a large one, such as a log, read a line at a time:
`createReadStream` reads the file in pieces, `createInterface` turns those into lines, and `for await`
waits for each one.

## Forms

```js form
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';

const lines = createInterface({ input: createReadStream(file) });
for await (const line of lines) {
  use(line);
}
```

## Examples

```js
import { createReadStream } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';

await writeFile('app.log', 'ok: start\nerror: disk full\nok: stop\n');

const errors = [];
for await (const line of createInterface({ input: createReadStream('app.log') })) {
  if (line.startsWith('error')) {
    errors.push(line);
  }
}
errors; // → ['error: disk full']
```

`break` or `return` stops early, and the rest is left unread:

```js
import { createReadStream } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';

await writeFile('big.txt', 'title\nmore\nand more\n');

async function firstLine(file) {
  for await (const line of createInterface({ input: createReadStream(file) })) {
    return line;
  }
}

await firstLine('big.txt'); // → 'title'
```

## Common slips

- It's `for await`, not `for`. The lines arrive over time.
- `for await` on the stream itself gives pieces of the file, not lines.
- `createInterface` takes an object: `{ input: ... }`, not the stream alone.
- Start the loop right after `createInterface`. An `await` in between can lose lines.
- A line comes without its line break, so add `\n` if you write it to a file.
- For a small file, `readFile` and `split('\n')` are simpler.
