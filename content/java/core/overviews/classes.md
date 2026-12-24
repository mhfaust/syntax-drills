A class bundles data (fields) with the code that uses it (methods). The constructor sets up a
new object.

## Forms

```java form
class Name {
    private Type field;

    Name(Type field) {
        this.field = field;
    }

    Type getField() {
        return field;
    }
}

Name object = new Name(value);
object.getField();
```

## Examples

```java
class Rectangle {
    private int width;
    private int height;

    Rectangle(int width, int height) {
        this.width = width;
        this.height = height;
    }

    int area() {
        return width * height;
    }
}

Rectangle box = new Rectangle(3, 4);
box.area();  // → 12
```

```java
class Counter {
    int count = 0;

    void increment() {
        count++;
    }
}

Counter clicks = new Counter();
clicks.increment();
clicks.increment();
int seen = clicks.count;  // → 2
```

## Common slips

- The constructor has the class's name and no return type. With `void` in front, it's just a
  method that `new` never calls.
- When a parameter has the same name as a field, write `this.name = name;`. A plain
  `name = name;` sets the parameter to itself.
- Create objects with `new`: `new Rectangle(3, 4)`.
- `private` fields can only be used inside the class, so give others a method such as
  `getName()`.
