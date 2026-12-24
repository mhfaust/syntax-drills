A type parameter such as `T` stands for a type that's chosen later. The compiler then checks
that it's used the same way throughout.

## Forms

```java form
class Name<T> {
    private T field;

    T method(T param) {
        return field;
    }
}

<T> T method(List<T> items) {
    return items.get(0);
}

<T extends Comparable<T>> T bounded(List<T> items) {
    return items.get(0);
}

void reads(List<? extends Type> items) {
    statement(items);
}

Name<Type> item = new Name<>();
```

## Examples

```java
class Box<T> {
    private final T value;

    Box(T value) {
        this.value = value;
    }

    T get() {
        return value;
    }
}

Box<String> name = new Box<>("Ana");
name.get().length();  // → 3
Box<Integer> count = new Box<>(4);
int next = count.get() + 1;  // → 5
```

```java
<T> T last(List<T> items) {
    return items.get(items.size() - 1);
}

<T extends Comparable<T>> T larger(T a, T b) {
    return a.compareTo(b) > 0 ? a : b;
}

double sum(List<? extends Number> numbers) {
    double total = 0;
    for (Number number : numbers) {
        total += number.doubleValue();
    }
    return total;
}

last(List.of("fig", "plum"));  // → "plum"
larger(3, 8);  // → 8
sum(List.of(1, 2));  // → 3.0
```

## Common slips

- A generic method declares its type before the return type: `<T> T first(List<T> items)`.
- Use `<>` when creating one: `new Box<>("a")`. A plain `new Box("a")` turns the checks off.
- Type arguments can't be primitives. Write `Box<Integer>`, not `Box<int>`.
- A `List<Integer>` isn't a `List<Number>`. Take a `List<? extends Number>` to accept both.
- You can't add to a `List<? extends Number>`, only read from it.
- `new T()` and `T.class` don't work, because the type is gone when the code runs.
