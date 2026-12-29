A type can have a type parameter too, which is filled in where the type is used: `Box<string>`.

## Forms

```ts form
type Box<T> = { value: T };
type Maybe<T> = T | null;
interface Pair<A, B> {
  first: A;
  second: B;
}
class Stack<T> {
  private items: T[] = [];
}
const box: Box<string> = { value: text };
```

## Examples

```ts
type Page<T> = { items: T[]; total: number };

const words: Page<string> = { items: ['kiwi'], total: 1 };
words.items[0].length; // → 4
const wrong: Page<string> = { items: [5], total: 1 }; // error
const bare: Page = { items: [], total: 0 }; // error
```

```ts
type Result<T> = { ok: true; value: T } | { ok: false; error: string };

function parse(text: string): Result<number> {
  const n = Number(text);
  return Number.isNaN(n) ? { ok: false, error: 'Not a number' } : { ok: true, value: n };
}

parse('12'); // → { ok: true, value: 12 }
parse('a'); // → { ok: false, error: 'Not a number' }
```

```ts
class Holder<T> {
  private value: T;

  constructor(value: T) {
    this.value = value;
  }

  get(): T {
    return this.value;
  }
}

const holder = new Holder('kiwi');
holder.get().toUpperCase(); // → 'KIWI'
```

## Common slips

- `Box` alone isn't a type. Fill it in: `Box<string>`.
- `<T>` goes right after the name being declared: `type Box<T> = ...`.
- In a class, `<T>` goes after the class name. The methods can use it without declaring it again.
- `new Stack()` without values to look at gives a stack of `unknown`. Write `new Stack<string>()`.
