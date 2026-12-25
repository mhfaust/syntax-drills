A class describes a kind of object. `new` makes one and runs the constructor, and `this` is the
object itself.

## Forms

```js form
class Name {
  field = startValue;

  constructor(parameter) {
    this.property = parameter;
  }

  method() {
    return this.property;
  }
}
const object = new Name(argument);
```

## Examples

```js
class Player {
  score = 0;

  constructor(name) {
    this.name = name;
  }

  win(points) {
    this.score += points;
    return this.score;
  }
}

const ana = new Player('Ana'); // → Player { score: 0, name: 'Ana' }
ana.win(5); // → 5
ana.name; // → 'Ana'
ana instanceof Player; // → true
```

## Common slips

- Inside a method, `score` alone isn't the field. Write `this.score`.
- Calling a class without `new` is an error.
- Methods have no `function` keyword, and no commas between them.
- A class must be declared above the line that uses it.
- `const f = ana.win` loses its `this`. Pass `(n) => ana.win(n)` instead.
