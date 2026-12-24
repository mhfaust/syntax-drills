A `Set` keeps each item once. A `HashSet` has no particular order.

## Forms

```java form
Set<Type> items = new HashSet<>();
Set<Type> unique = new HashSet<>(list);
items.add(item);
items.contains(item);
items.remove(item);
items.retainAll(others);
items.addAll(others);
items.removeAll(others);
```

## Examples

```java
Set<String> seen = new HashSet<>();
seen.add("fig");  // → true
seen.add("fig");  // → false
seen.size();  // → 1
seen.contains("fig");  // → true
Set<Integer> unique = new HashSet<>(List.of(3, 1, 3, 1));
unique.size();  // → 2
```

```java
Set<Integer> first = Set.of(1, 2, 3);
Set<Integer> second = Set.of(2, 3, 4);
Set<Integer> both = new TreeSet<>(first);
both.retainAll(second);  // → true
System.out.println(both);  // → [2, 3]
```

## Common slips

- A set has no `get` and no indexes. Loop over it, or ask `contains`.
- `add` says whether the item was new, so you don't need `contains` first.
- `retainAll`, `addAll` and `removeAll` change the set they're called on. Copy it first to keep
  the original.
- `Set.of(1, 1)` throws an **illegal argument** error. `new HashSet<>(List.of(1, 1))` is fine.
- For a fixed order, use a `LinkedHashSet` (as added) or a `TreeSet` (sorted).
- Your own class needs `equals` and `hashCode` for a set to spot repeats. Records have them.
