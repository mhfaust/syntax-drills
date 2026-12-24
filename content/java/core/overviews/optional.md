An `Optional` holds one value or nothing. Returning one tells the caller that the answer may be
missing.

## Forms

```java form
Optional<Type> full = Optional.of(value);
Optional<Type> maybe = Optional.ofNullable(value);
Optional<Type> none = Optional.empty();
maybe.orElse(fallback);
maybe.map(x -> value).orElse(fallback);
maybe.ifPresent(x -> statement(x));
maybe.orElseThrow(() -> new ExceptionType("message"));
maybe.isPresent();
```

## Examples

```java
Optional<String> found = Optional.of("river");
Optional<String> none = Optional.empty();
found.orElse("nothing");  // → "river"
none.orElse("nothing");  // → "nothing"
int size = found.map(word -> word.length()).orElse(0);  // → 5
none.isPresent();  // → false
found.ifPresent(word -> System.out.println(word));
```

```java
Map<String, Integer> stock = Map.of("mug", 3);

Optional<Integer> find(Map<String, Integer> items, String key) {
    return Optional.ofNullable(items.get(key));
}

find(stock, "mug").orElse(0);  // → 3
find(stock, "lamp").orElse(0);  // → 0
```

## Common slips

- `Optional.of(null)` is a **null pointer** error. Use `ofNullable` when the value may be `null`.
- `get()` on an empty one throws an error. Use `orElse`, or `orElseThrow` to choose the error.
- `map` gives another `Optional`, so end with `orElse` to get the value out.
- `orElseThrow` takes a lambda that makes the exception: `() -> new SomeException("...")`.
- Never return `null` from a method that returns an `Optional`. Return `Optional.empty()`.
- Use it for return values, not for fields or parameters.
