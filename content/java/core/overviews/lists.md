A `List` holds items in order. Indexes start at 0. Use `new ArrayList<>()` for a list you can
change, and `List.of(...)` for a fixed one.

## Forms

```java form
List<Type> items = new ArrayList<>();
List<Type> fixed = List.of(a, b, c);
items.add(item);
items.get(index);
items.set(index, item);
items.size();
items.contains(item);
```

## Examples

```java
List<String> cities = new ArrayList<>();
cities.add("Oslo");
cities.add("Lima");
cities.size();  // → 2
cities.get(0);  // → "Oslo"
cities.get(cities.size() - 1);  // → "Lima"
cities.contains("Rome");  // → false
cities.set(0, "Bern");
System.out.println(cities);  // → [Bern, Lima]
```

```java
List<Integer> numbers = new ArrayList<>(List.of(3, 1, 2));
numbers.add(9);
System.out.println(numbers);  // → [3, 1, 2, 9]
```

## Common slips

- Lists use methods, not brackets: `items.get(0)`, not `items[0]`. Brackets are for arrays.
- It's `size()` for a list, `length()` for a string and `length` for an array.
- The type in `<>` can't be a primitive. Write `List<Integer>`, not `List<int>`.
- Adding to `List.of(...)` is an **unsupported operation**. Copy it first:
  `new ArrayList<>(List.of(1, 2))`.
- `get(size())` is one past the end, an **index out of bounds** error.
