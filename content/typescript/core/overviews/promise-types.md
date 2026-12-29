`Promise<string>` is a promise that gives text in the end. An `async` function always returns a
promise, and `await` takes the value out of it.

## Forms

```ts form
async function f(id: number): Promise<string> {}
async function g(): Promise<void> {}
const h = async (id: number): Promise<string> => value;
function i(load: () => Promise<string>): void {}
```

## Examples

```ts
async function fetchAge(name: string): Promise<number> {
  return name.length * 10;
}

const age: number = await fetchAge('Ana'); // → 30
const wrong: number = fetchAge('Ana'); // error
```

```ts
async function fetchCity(id: number): Promise<string | null> {
  return id === 1 ? 'Rome' : null;
}

const city = await fetchCity(2); // → null
city.length; // error
```

```ts
async function twice(load: () => Promise<number>): Promise<number> {
  return (await load()) + (await load());
}

await twice(async () => 4); // → 8
await twice(() => 4); // error
```

## Common slips

- An `async` function's return type is `Promise<number>`, not `number`, even though it returns a number.
- `Promise<void>` is for a promise that finishes without a value.
- Without `await` you have the promise, not what is in it.
- `new Promise(...)` can't tell what it will give. Write `new Promise<string>(...)`, or a return type.
