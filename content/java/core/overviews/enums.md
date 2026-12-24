An enum is a type with a fixed set of values. Each value is one object, so `==` is safe.

## Forms

```java form
enum Name { FIRST, SECOND, THIRD }

enum Other {
    FIRST(value), SECOND(value);

    private final Type field;

    Other(Type field) {
        this.field = field;
    }
}

Name item = Name.FIRST;
Name.values();
Name.valueOf("FIRST");
item.name();
```

## Examples

```java
enum Light { RED, AMBER, GREEN }

Light light = Light.valueOf("RED");
boolean stop = light == Light.RED;  // → true
light.name();  // → "RED"
int howMany = Light.values().length;  // → 3
for (Light each : Light.values()) {
    System.out.println(each);
}
```

```java
enum Size {
    SMALL(5), LARGE(8);

    private final int price;

    Size(int price) {
        this.price = price;
    }

    int price() {
        return price;
    }
}

Size.LARGE.price();  // → 8
```

## Common slips

- Write the type in front: `Light.RED`, not `RED`. Only a `case` leaves it out.
- With fields or methods, the list of values ends with `;`.
- The constructor can't be `public`, and you never call it with `new`.
- `valueOf` needs the exact name. `Light.valueOf("red")` is an **illegal argument** error.
- To look things up by enum value, use an `EnumMap`: `new EnumMap<>(Light.class)`.
