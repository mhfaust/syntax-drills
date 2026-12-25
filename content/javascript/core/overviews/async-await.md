A promise stands for a value that arrives later. `await` waits for it, and only works in an `async`
function or at the top of a module.

## Forms

```js form
async function name(parameter) {
  const value = await promise;
  return value;
}
const arrow = async () => await promise;
```

## Examples

```js
const load = async (id) => {
  if (id > 9) {
    throw new Error('not found');
  }
  return `item ${id}`;
};

const item = await load(1); // → 'item 1'
load(1); // → a Promise

async function loadOr(id) {
  try {
    return await load(id);
  } catch {
    return 'none';
  }
}

await loadOr(2); // → 'item 2'
await loadOr(10); // → 'none'
```

## Common slips

- Without `await`, you get the promise, not its value.
- An `async` function always returns a promise, so its caller has to `await` it too.
- In `try`, write `return await load(id)`. Without `await`, the `catch` never sees the error.
- `await` doesn't work inside `forEach`. Use a `for...of` loop.
- To read from the value, wrap the wait: `(await load(1)).length`.
