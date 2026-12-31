`node:fs/promises` also works with folders. As with files, `await` every call.

## Forms

```js form
import { mkdir, readdir, rm, stat } from 'node:fs/promises';

await mkdir(folder); // make one folder
await mkdir(folder, { recursive: true }); // and the ones it is in
const names = await readdir(folder); // the names in it
await rm(folder, { recursive: true }); // remove it and all it holds
const info = await stat(path);
info.isDirectory(); // or isFile()
info.size; // in bytes
```

## Examples

```js
import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';

await mkdir('site/images', { recursive: true });
await writeFile('site/index.html', '<h1>Hi</h1>');

const names = await readdir('site');
names.sort(); // → ['images', 'index.html']

const info = await stat('site/index.html');
info.isDirectory(); // → false
info.size; // → 11

await rm('site/images', { recursive: true });
await readdir('site'); // → ['index.html']
```

## Common slips

- `readdir` gives names, not paths. To open one, join it: `path.join(folder, name)`.
- `readdir` lists folders too, and doesn't promise an order.
- Without `recursive`, `mkdir` fails if the folder is there, or if the one around it isn't.
- Without `recursive`, `rm` only removes files.
- `rm` deletes for good. Nothing goes to the trash.
- `writeFile` doesn't make folders, so use `mkdir` first.
