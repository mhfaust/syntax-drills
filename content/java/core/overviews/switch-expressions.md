A switch expression picks one value. Each `case` has an arrow and a result, and nothing falls
through to the next. It needs Java 14.

## Forms

```java form
Type result = switch (value) {
    case ONE -> x;
    case TWO, THREE -> y;
    default -> {
        statement();
        yield z;
    }
};
```

## Examples

```java
int day = 6;
String kind = switch (day) {
    case 6, 7 -> "weekend";
    default -> "weekday";
};
System.out.println(kind);  // → weekend
```

```java
enum Light { RED, AMBER, GREEN }

String action(Light light) {
    return switch (light) {
        case RED -> "stop";
        case AMBER -> "wait";
        case GREEN -> "go";
    };
}

action(Light.GREEN);  // → "go"
```

```java
String size = "XL";
int price = switch (size) {
    case "S" -> 5;
    case "M" -> 8;
    default -> {
        int extra = size.length();
        yield 10 + extra;
    }
};
System.out.println(price);  // → 12
```

## Common slips

- It ends with `};`, since it's part of a statement.
- Every value must be covered (**not exhaustive**). Add a `default`, or cover every value of an
  enum.
- A block after `->` gives its value with `yield`, not `return`.
- Don't mix `case x ->` and the older `case x:` in one switch.
- Write enum values without the type: `case RED`, not `case Light.RED`, which needs Java 21.
