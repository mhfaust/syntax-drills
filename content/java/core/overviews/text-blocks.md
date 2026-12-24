A text block is a `String` over several lines, between `"""` marks. Quotes need no backslash.
It needs Java 15.

## Forms

```java form
String name = """
    first line
    second line
    """;
String filled = """
    Dear %s,
    """.formatted(value);
```

## Examples

```java
String text = """
    river
      stone
    """;
text.equals("river\n  stone\n");  // → true
String noBreak = """
    river
    stone""";
noBreak.equals("river\nstone");  // → true
```

```java
String json = """
    {"name": "Ana"}
    """;
System.out.println(json.trim());  // → {"name": "Ana"}
String note = """
    Dear %s,
    you have %d points.
    """.formatted("Ana", 5);
note.contains("Dear Ana,");  // → true
```

## Common slips

- The text starts on the line after the opening `"""`. Putting text on the same line doesn't
  compile.
- The leftmost line, counting the closing `"""`, sets the margin. Only spaces beyond it are part
  of the text.
- With the closing `"""` on its own line, the text ends with a line break. Put it right after
  the last word to leave that out.
- Variables aren't filled in by themselves. Use `formatted`, with `%s` and `%d`.
- The semicolon goes after the closing `"""`.
