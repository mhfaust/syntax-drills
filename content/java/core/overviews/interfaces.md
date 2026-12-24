An interface lists methods without saying how they work. A class that implements it must supply
them, and can then be used wherever the interface is asked for.

## Forms

```java form
interface Name {
    ReturnType method(Type param);

    default ReturnType other() {
        return value;
    }
}

class Kind implements Name {
    @Override
    public ReturnType method(Type param) {
        return value;
    }
}

Name item = new Kind();
```

## Examples

```java
interface Shape {
    int area();

    default String describe() {
        return "area " + area();
    }
}

class Square implements Shape {
    int side;

    Square(int side) {
        this.side = side;
    }

    @Override
    public int area() {
        return side * side;
    }
}

int total(List<Shape> shapes) {
    int sum = 0;
    for (Shape shape : shapes) {
        sum += shape.area();
    }
    return sum;
}

Shape tile = new Square(3);
tile.area();  // → 9
tile.describe();  // → "area 9"
total(List.of(tile, new Square(2)));  // → 13
```

## Common slips

- A class `implements` an interface and `extends` another class.
- The implementing method must be `public`, even though the interface doesn't say so.
- Methods in an interface end with `;` and have no body, unless they're `default` or `static`.
- `new Shape()` doesn't work. Create a class that implements it.
- `@Override` is optional, but it makes the compiler catch a misspelled method name.
