A lambda is a small function you can store or pass along: parameters, `->`, then a result. Its
type is an interface with one method.

## Forms

```java form
Predicate<Type> test = x -> condition;
Function<Type, Result> convert = x -> value;
BiFunction<Type, Type, Result> combine = (a, b) -> value;
Consumer<Type> use = x -> {
    statement(x);
    statement();
};
Function<Type, Result> same = Type::method;
```

## Examples

```java
Predicate<Integer> isBig = n -> n > 10;
isBig.test(12);  // → true
Function<String, Integer> size = s -> s.length();
size.apply("river");  // → 5
Function<String, String> upper = String::toUpperCase;
upper.apply("ada");  // → "ADA"
```

```java
List<String> words = new ArrayList<>(List.of("banana", "fig", "kiwi"));
words.sort(Comparator.comparing(w -> w.length()));
System.out.println(words);  // → [fig, kiwi, banana]
words.removeIf(w -> w.startsWith("k"));
words.forEach(w -> System.out.println(w));
words.size();  // → 2
```

## Common slips

- The arrow is `->`. `=>` is from other languages.
- With no braces, there's no `return` and no `;` in the lambda. With braces, you need both.
- Two parameters need parentheses: `(a, b) -> a + b`. So do none: `() -> 1`.
- A lambda can only use outside variables that never change (**not effectively final**).
- Call it through its method: `isBig.test(3)`, not `isBig(3)`.
- A method reference has no parentheses: `String::length`, not `String::length()`.
