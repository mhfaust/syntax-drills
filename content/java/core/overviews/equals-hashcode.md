By default, two objects are equal only if they're the same object. Override `equals` to compare
their fields, and always override `hashCode` with it.

## Forms

```java form
@Override
public boolean equals(Object other) {
    return other instanceof Name name && field.equals(name.field);
}

@Override
public int hashCode() {
    return Objects.hash(field, otherField);
}

Objects.equals(a, b);
```

## Examples

```java
class Point {
    int x;
    int y;

    Point(int x, int y) {
        this.x = x;
        this.y = y;
    }

    @Override
    public boolean equals(Object other) {
        return other instanceof Point point && x == point.x && y == point.y;
    }

    @Override
    public int hashCode() {
        return Objects.hash(x, y);
    }
}

Point first = new Point(1, 2);
Point second = new Point(1, 2);
boolean sameObject = first == second;  // → false
first.equals(second);  // → true
Set<Point> points = new HashSet<>(List.of(first, second));
points.size();  // → 1
Objects.equals(null, first);  // → false
```

Before Java 16, `equals` needs a cast:

```java
class Tag {
    String name;

    Tag(String name) {
        this.name = name;
    }

    @Override
    public boolean equals(Object other) {
        if (!(other instanceof Tag)) {
            return false;
        }
        Tag tag = (Tag) other;
        return Objects.equals(name, tag.name);
    }

    @Override
    public int hashCode() {
        return Objects.hash(name);
    }
}

new Tag("a").equals(new Tag("a"));  // → true
```

## Common slips

- The parameter is `Object`, not your own type. Otherwise you add a second `equals` that
  collections never call. `@Override` catches this.
- With `equals` but no `hashCode`, a `HashSet` or `HashMap` can't find equal objects.
- Use the same fields in both.
- Compare text fields with `equals` and numbers with `==`. `Objects.equals` handles `null` too.
- A record writes both for you, so use one when you only need to hold data.
