A getter reads like a property, `static` puts a method on the class itself, and `#` keeps a field
private to the class.

## Forms

```js form
class Name {
  #hidden = startValue;

  get property() {
    return this.#hidden;
  }

  static create(parameter) {
    return new Name(parameter);
  }
}
```

## Examples

```js
class Account {
  #balance = 0;

  deposit(amount) {
    this.#balance += amount;
  }

  get balance() {
    return this.#balance;
  }

  static withBonus(amount) {
    const account = new Account();
    account.deposit(amount + 10);
    return account;
  }
}

const account = Account.withBonus(5);
account.balance; // → 15
Object.keys(account); // → []
```

## Common slips

- Read a getter without parentheses: `account.balance`.
- A getter alone can't be assigned to. That needs a `set` too.
- Call a static method on the class, not on an object made from it.
- A private field must be declared in the class body, and the `#` is always part of its name.
- Using `account.#balance` outside the class is a syntax error.
