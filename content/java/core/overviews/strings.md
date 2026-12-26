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

## Format codes

In `String.format`, each code takes the next value, except `%%` and `%n`, which take none.

| Code   | Use it for                                        |
| ------ | ------------------------------------------------- |
| `%s`   | text, or any value as text                        |
| `%d`   | a whole number                                    |
| `%.2f` | a decimal rounded to 2 places                     |
| `%,d`  | a whole number with thousands separators          |
| `%5d`  | at least 5 characters wide, lined up on the right |
| `%-5s` | at least 5 characters wide, lined up on the left  |
| `%05d` | filled with zeros to 5 digits                     |
| `%%`   | a percent sign                                    |
| `%n`   | a new line                                        |

```java
String.format("%d mugs", 3);  // → "3 mugs"
String.format("%.2f", 3.14159);  // → "3.14"
String.format("%.0f", 3.7);  // → "4"
String.format("%,d", 1234567);  // → "1,234,567"
String.format("%,.2f", 1234.5);  // → "1,234.50"
String.format("[%5d]", 42);  // → "[   42]"
String.format("[%-5s]", "mug");  // → "[mug  ]"
String.format("%05d", 42);  // → "00042"
String.format("%.1f%%", 12.34);  // → "12.3%"
```

## Common slips

- Compare text with `equals`. `==` asks whether both are the same object, so it can be `false`
  for equal text.
- `text.trim();` alone does nothing useful. Keep the result: `text = text.trim();`.
- `substring(start, end)` leaves out the character at `end`.
- Calling a method on `null` is a **null pointer** error. `"yes".equals(text)` is safe even
  when `text` is `null`.
- `%d` is for whole numbers and `%.2f` for decimals. The wrong one is an error when it runs.
