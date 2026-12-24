A method has a return type, a name and typed parameters. Use `void` when it returns nothing.

## Forms

```java form
ReturnType name(Type param, Type other) {
    return value;
}

void name(Type param) {
    statement();
}
```

## Examples

```java
int square(int n) {
    return n * n;
}

boolean isLong(String text) {
    return text.length() > 5;
}

square(4);  // → 16
isLong("harbor");  // → true
```

```java
void shout(String text) {
    System.out.println(text.toUpperCase() + "!");
}

int largest(List<Integer> numbers) {
    int best = numbers.get(0);
    for (int n : numbers) {
        if (n > best) {
            best = n;
        }
    }
    return best;
}

shout("hi");
largest(List.of(4, 9, 2));  // → 9
```

## Common slips

- The return type comes first, with no keyword such as `def` or `function`.
- Every parameter needs its own type: `(int a, int b)`, not `(int a, b)`.
- Unless it's `void`, every path must `return` a value (**missing return**).
- A `void` method gives you nothing to store.
- In a real class you'll often see `public` or `static` in front. `static` means it belongs to
  the class, not to an object.
