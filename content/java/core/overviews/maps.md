A `Map` looks up a value by its key. A `HashMap` keeps no particular order.

## Forms

```java form
Map<KeyType, ValueType> map = new HashMap<>();
map.put(key, value);
map.get(key);
map.getOrDefault(key, fallback);
map.containsKey(key);
for (Map.Entry<KeyType, ValueType> entry : map.entrySet()) {
    statement(entry.getKey(), entry.getValue());
}
```

## Examples

```java
Map<String, Integer> ages = new HashMap<>();
ages.put("Ana", 36);
ages.put("Ben", 41);
ages.get("Ana");  // → 36
ages.get("Eli");  // → null
ages.getOrDefault("Eli", 0);  // → 0
ages.containsKey("Ben");  // → true
ages.size();  // → 2
```

```java
Map<String, Integer> stock = Map.of("mug", 3, "lamp", 4);
int total = 0;
for (Map.Entry<String, Integer> entry : stock.entrySet()) {
    total += entry.getValue();
}
System.out.println(total);  // → 7
```

## Common slips

- `get` gives `null` for a missing key. Storing that in an `int` is a **null pointer** error,
  so use `getOrDefault`.
- Brackets don't work: `map.put("a", 1)`, not `map["a"] = 1`.
- `put` on a key that's already there replaces its value.
- Don't rely on the order of a `HashMap`. A `LinkedHashMap` keeps the order you added things,
  and a `TreeMap` sorts by key.
- `Map.of(...)` can't be changed afterwards (**unsupported operation**).
