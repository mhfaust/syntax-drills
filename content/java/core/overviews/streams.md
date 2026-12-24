A stream passes the items of a collection through a chain of steps. `collect` at the end builds
the result.

## Forms

```java form
List<Type> result = items.stream()
    .filter(x -> condition)
    .map(x -> value)
    .sorted()
    .limit(count)
    .collect(Collectors.toList());
```

## Examples

```java
List<Integer> scores = List.of(7, 12, 3, 15);
List<Integer> high = scores.stream().filter(n -> n > 5).collect(Collectors.toList());  // → [7, 12, 15]
List<Integer> tens = scores.stream().map(n -> n * 10).collect(Collectors.toList());  // → [70, 120, 30, 150]
List<Integer> low = scores.stream().sorted().limit(2).collect(Collectors.toList());  // → [3, 7]
System.out.println(scores);  // → [7, 12, 3, 15]
```

```java
List<String> names = List.of("Ana", "Benjamin", "Chen");
List<String> shortNames = names.stream()
    .filter(name -> name.length() < 5)
    .map(name -> name.toUpperCase())
    .collect(Collectors.toList());
System.out.println(shortNames);  // → [ANA, CHEN]
```

## Common slips

- Start with `.stream()`. A `List` has no `filter` or `map` of its own.
- Without a last step such as `collect`, nothing runs.
- `filter` keeps the items where the condition is `true`. `map` changes each item.
- The original list stays the same, so store the result.
- A stream works once. Call `.stream()` again for another pass.
- From Java 16, `.toList()` does the job of `.collect(Collectors.toList())`, but the list it
  gives can't be changed.
