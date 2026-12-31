A program gets its input when it's started: arguments after its name, and environment variables, which
are settings from outside. In `PORT=3000 node app.js Ana --loud`, `PORT` is a variable, and `Ana` and
`--loud` are arguments.

`process` is always there, so you don't have to import it.

## Forms

```js form
process.argv.slice(2); // the arguments
process.argv[2]; // the first one, or undefined
process.env.NAME; // a variable, or undefined
process.exitCode = 1; // say that it failed, once it ends
```

## Examples

The first two items of `process.argv` are the paths of `node` and of the program:

```js
/* What process.argv is for: node app.js Ana 3 */
const argv = ['/usr/local/bin/node', '/work/app.js', 'Ana', '3'];

const [name, count] = argv.slice(2);
name; // → 'Ana'
Number(count) + 1; // → 4
argv.includes('--loud'); // → false
```

A variable that isn't set is `undefined`, so `??` gives a fallback:

```js
Number(process.env.PORT ?? 8080); // → 8080

process.env.PORT = '3000';
Number(process.env.PORT ?? 8080); // → 3000
```

## Common slips

- Arguments start at `process.argv[2]`, not 0.
- Arguments and variables are always text, so turn numbers into numbers with `Number`.
- `DEBUG=false` sets the text `'false'`, which counts as true in an `if`.
- An exit code of 0 means it worked, and anything else that it failed.
- `process.exit(1)` stops right there, even if something is still being written. Setting
  `process.exitCode` lets it finish.
- For many options, `parseArgs` from `node:util` sorts them out. The exercises don't use it.
