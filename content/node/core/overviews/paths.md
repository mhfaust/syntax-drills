`node:path` puts paths together and takes them apart. It only works on the text, so the files don't
have to exist.

## Forms

```js form
import path from 'node:path';

path.join(folder, name); // one path from its parts
path.resolve(name); // an absolute path, from the current folder
path.dirname(file); // the folder
path.basename(file); // the last part
path.basename(file, ending); // the last part, without that ending
path.extname(file); // the extension, with its dot
```

## Examples

```js
import path from 'node:path';

const file = path.join('/home/ana/', 'notes', 'todo.txt'); // → '/home/ana/notes/todo.txt'

path.dirname(file); // → '/home/ana/notes'
path.basename(file); // → 'todo.txt'
path.extname(file); // → '.txt'
path.basename(file, path.extname(file)); // → 'todo'
```

`join` also tidies up `..` and extra slashes:

```js
import path from 'node:path';

path.join('site/', '/img', '../index.html'); // → 'site/index.html'
path.extname('photo.old.jpg'); // → '.jpg'
path.resolve('a.txt') === path.join(process.cwd(), 'a.txt'); // → true
```

## Common slips

- Adding text with `/` doubles the slash if the folder already ends in one. `join` doesn't.
- `extname` includes the dot, and only gives the last extension.
- `join` doesn't make a path absolute. `resolve` does.
- A relative path starts at the folder the program was started in, not the one its code is in.
- On Windows, `node:path` uses `\`. These exercises use `/`.
