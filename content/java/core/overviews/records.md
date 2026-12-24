A record is a class for holding data. One line gives you the fields, a constructor, a method to
read each field, and `equals`, `hashCode` and `toString`. It needs Java 16.

## Forms

```java form
record Name(Type first, Type second) { }

record Other(Type field) {
    Other {
        check(field);
    }

    Type method() {
        return field;
    }
}

Name item = new Name(a, b);
item.first();
```

## Examples

```java
record Point(int x, int y) { }

Point p = new Point(2, 3);
p.x();  // → 2
System.out.println(p);  // → Point[x=2, y=3]
p.equals(new Point(2, 3));  // → true
```

```java
record Range(int low, int high) {
    Range {
        if (low > high) {
            throw new IllegalArgumentException("low is above high");
        }
    }

    int size() {
        return high - low;
    }
}

new Range(3, 10).size();  // → 7
```

## Common slips

- Read a field with a method named after it: `p.x()`, not `p.getX()`.
- Fields can't change. Make a new record instead: `new Point(p.x() + 1, p.y())`.
- The braces are required, even when they're empty: `record Point(int x, int y) { }`.
- A compact constructor has no parentheses, and sets the fields by itself at the end.
- You can't add more fields in the body, unless they're `static`.
- A record can implement interfaces, but it can't extend a class.
