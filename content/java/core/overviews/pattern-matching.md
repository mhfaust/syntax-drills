A pattern tests what a value is and names it, with no cast. Type patterns in `instanceof` need
Java 16. Patterns in `switch`, and record patterns, need Java 21.

## Forms

```java form
if (value instanceof Type name) {
    statement(name);
}
if (value instanceof Type name && condition) {
    statement(name);
}
if (value instanceof RecordType(Type a, Type b)) {
    statement(a, b);
}
Type result = switch (value) {
    case TypeA a -> x;
    case TypeB b when condition -> y;
    case RecordType(var a, var b) -> z;
    default -> other;
};
```

## Examples

```java
Object value = "river";
int size = 0;
if (value instanceof String text && !text.isEmpty()) {
    size = text.length();
}
System.out.println(size);  // → 5
```

```java
sealed interface Shape permits Square, Box { }

record Square(int side) implements Shape { }

record Box(int width, int height) implements Shape { }

int area(Shape shape) {
    return switch (shape) {
        case Square s -> s.side() * s.side();
        case Box(int width, int height) -> width * height;
    };
}

area(new Square(4));  // → 16
area(new Box(2, 5));  // → 10
```

```java
String describe(Object value) {
    return switch (value) {
        case Integer n when n < 0 -> "negative";
        case Integer n -> "number " + n;
        case String s -> "text " + s;
        default -> "other";
    };
}

describe(-3);  // → "negative"
describe(8);  // → "number 8"
describe(true);  // → "other"
```

## Common slips

- The name comes after the type: `value instanceof String text`.
- Combine with `&&`, not `||`. After `||` the value may not be that type, so the name isn't
  there.
- Put the narrower `case` first. One that can never be reached doesn't compile.
- A `switch` with patterns must cover everything (**not exhaustive**). With a `sealed` type, the
  permitted kinds are enough. Otherwise add a `default`.
- A type pattern never matches `null`, and a `switch` on `null` throws a **null pointer** error
  unless it has a `case null`.
