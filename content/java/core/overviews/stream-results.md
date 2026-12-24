Some last steps give a single answer instead of a list.

## Forms

```java form
long count = items.stream().filter(x -> condition).count();
boolean any = items.stream().anyMatch(x -> condition);
boolean all = items.stream().allMatch(x -> condition);
int total = items.stream().mapToInt(x -> number).sum();
String text = items.stream().collect(Collectors.joining(", "));
Type first = items.stream().filter(x -> condition).findFirst().orElse(fallback);
```

## Examples

```java
List<Integer> scores = List.of(7, 12, 3);
long high = scores.stream().filter(n -> n > 5).count();  // → 2
boolean anyLow = scores.stream().anyMatch(n -> n < 5);  // → true
boolean allLow = scores.stream().allMatch(n -> n < 5);  // → false
int total = scores.stream().mapToInt(n -> n).sum();  // → 22
```

```java
List<String> names = List.of("Ana", "Benjamin", "Chen");
String line = names.stream().collect(Collectors.joining(", "));  // → "Ana, Benjamin, Chen"
String first = names.stream().filter(n -> n.length() > 5).findFirst().orElse("none");  // → "Benjamin"
String missing = names.stream().filter(n -> n.length() > 9).findFirst().orElse("none");  // → "none"
```

## Common slips

- `count()` gives a `long`. Storing it in an `int` is a **type mismatch**.
- `sum()` needs a stream of numbers, so call `mapToInt` first.
- `findFirst()` gives an `Optional`, which may be empty. `orElse` gets the value out.
- `anyMatch` takes the condition itself, so you don't need `filter` before it.
- `joining` only works on text. Turn other things into text with `map(x -> String.valueOf(x))`.
