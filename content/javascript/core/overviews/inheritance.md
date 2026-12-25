With `extends`, a class starts with everything another class has. `super` reaches the version from
that class.

## Forms

```js form
class Child extends Parent {
  constructor(parameter, other) {
    super(parameter);
    this.other = other;
  }

  method() {
    return super.method();
  }
}
```

## Examples

```js
class Animal {
  constructor(name) {
    this.name = name;
  }

  describe() {
    return this.name;
  }
}

class Dog extends Animal {
  constructor(name, breed) {
    super(name);
    this.breed = breed;
  }

  describe() {
    return `${super.describe()} the ${this.breed}`;
  }
}

const rex = new Dog('Rex', 'poodle');
rex.describe(); // → 'Rex the poodle'
rex instanceof Animal; // → true
```

## Common slips

- Call `super(...)` before using `this` in the constructor.
- Without a constructor of its own, a class uses its parent's.
- `super.describe()` calls the parent's method. `this.describe()` would call itself forever.
- For your own errors, extend `Error` and pass it the message.
