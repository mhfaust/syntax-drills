A `String` never changes. Every method gives you a new one, so store or use the result.

## Forms

```java form
text.equals(other);
text.length();
text.trim();
text.toUpperCase();
text.contains(part);
text.substring(start, end);
String.format("%s costs %.2f", name, price);
```

## Examples

```java
String raw = "  Harbor ";
String clean = raw.trim();  // → "Harbor"
clean.equals("Harbor");  // → true
clean.length();  // → 6
clean.toLowerCase();  // → "harbor"
clean.contains("arb");  // → true
clean.substring(0, 3);  // → "Har"
clean.substring(3);  // → "bor"
```

```java
String item = "mug";
double price = 7.5;
String line = String.format("%s: $%.2f", item, price);  // → "mug: $7.50"
String joined = item + " x" + 2;  // → "mug x2"
```

## Common slips

- Compare text with `equals`. `==` asks whether both are the same object, so it can be `false`
  for equal text.
- `text.trim();` alone does nothing useful. Keep the result: `text = text.trim();`.
- `substring(start, end)` leaves out the character at `end`.
- Calling a method on `null` is a **null pointer** error. `"yes".equals(text)` is safe even
  when `text` is `null`.
- `%d` is for whole numbers and `%.2f` for decimals. The wrong one is an error when it runs.
