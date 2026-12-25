`then` and `catch` say what to do when a promise is done or fails. `Promise.all` waits for several
at once.

## Forms

```js form
promise.then((value) => statement(value));
promise.catch((error) => statement(error));
const [first, second] = await Promise.all([promise, other]);
new Promise((resolve, reject) => {
  statement(resolve);
});
```

## Examples

```js
const load = async (id) => id * 10;
await load(2).then((n) => n + 1); // → 21
const [a, b] = await Promise.all([load(1), load(2)]);
console.log(a, b); // → 10 20
await Promise.all([3, 4].map((id) => load(id))); // → [30, 40]
await Promise.reject(new Error('oops')).catch((error) => error.message); // → 'oops'
```

```js
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
await wait(5);
console.log('waited'); // → waited
```

## Common slips

- Pass `then` a function: `then(() => show())`, not `then(show())`.
- In a chain, `return` the next promise, or nothing waits for it.
- `Promise.all` takes one array, and fails as soon as one of them does.
- `map` with an async function gives an array of promises. Wrap it in `await Promise.all(...)`.
- Two `await`s in a row wait for one after the other. `Promise.all` lets them run together.
