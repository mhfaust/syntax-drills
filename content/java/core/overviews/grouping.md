These collectors turn a stream into a map. `groupingBy` makes a list for each key, and a second
collector can do something else with each group.

## Forms

```java form
items.stream().collect(Collectors.groupingBy(x -> key));
items.stream().collect(Collectors.groupingBy(x -> key, Collectors.counting()));
items.stream().collect(Collectors.groupingBy(x -> key, Collectors.summingInt(x -> number)));
items.stream().collect(Collectors.partitioningBy(x -> condition));
items.stream().collect(Collectors.toMap(x -> key, x -> value));
```

## Examples

```java
List<String> words = List.of("fig", "plum", "kiwi", "fig");
Map<Integer, List<String>> byLength = words.stream()
    .collect(Collectors.groupingBy(word -> word.length()));
System.out.println(byLength);  // → {3=[fig, fig], 4=[plum, kiwi]}
Map<String, Long> counts = words.stream()
    .collect(Collectors.groupingBy(word -> word, Collectors.counting()));
counts.get("fig");  // → 2
```

```java
List<Integer> scores = List.of(7, 12, 3);
Map<Boolean, List<Integer>> parts = scores.stream()
    .collect(Collectors.partitioningBy(n -> n > 5));
parts.get(true);  // → [7, 12]
parts.get(false);  // → [3]
```

```java
List<String> names = List.of("Ana", "Benjamin");
Map<String, Integer> sizes = names.stream()
    .collect(Collectors.toMap(name -> name, name -> name.length()));
sizes.get("Benjamin");  // → 8
```

## Common slips

- They go inside `collect(...)`. A stream has no `groupingBy` of its own.
- `counting()` gives `Long`, so the map is a `Map<String, Long>`.
- `toMap` throws an **illegal state** error when two items have the same key. Pass a third
  argument to combine them, such as `(a, b) -> a + b`.
- `groupingBy` has no entry for a key nothing had, so `get` gives `null`. `partitioningBy` always
  has both `true` and `false`.
- The map has no particular order. For sorted keys, use
  `groupingBy(x -> key, TreeMap::new, Collectors.toList())`.
