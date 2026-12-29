A class lists its fields with their types. `private` keeps a field inside the class, and `implements`
checks that the class has what an interface asks for.

## Forms

```ts form
class Name implements Interface {
  field: string;
  readonly fixed: number;
  private hidden: string[] = [];
  constructor(field: string) {}
  method(item: string): void {}
}
```

## Examples

```ts
class Account {
  readonly id: number;
  private balance = 0;

  constructor(id: number) {
    this.id = id;
  }

  deposit(amount: number): number {
    this.balance += amount;
    return this.balance;
  }
}

const account = new Account(7);
account.deposit(50); // → 50
account.balance; // error
account.id = 8; // error
```

```ts
interface Speaker {
  speak(): string;
}

class Dog implements Speaker {
  speak(): string {
    return 'Woof';
  }
}

const speaker: Speaker = new Dog();
speaker.speak(); // → 'Woof'
```

## Common slips

- A field has to be declared in the class. Setting `this.name` in the constructor isn't enough.
- A field needs a value where it's declared or in the constructor, unless its type allows `undefined`.
- `implements` only checks. It doesn't add anything to the class, so write the fields and types out.
- `private` is only checked by the compiler. `#name` is private when the code runs too.
- The constructor has no return type.
