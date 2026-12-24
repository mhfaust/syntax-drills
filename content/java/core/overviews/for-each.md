A for-each loop runs its body once for each item of a list, set or array.

## Forms

```java form
for (Type item : items) {
    statement();
}
```

## Examples

```java
int total = 0;
for (int n : List.of(2, 3, 5)) {
    total += n;
}
System.out.println(total);  // → 10
```

```java
String longest = "";
for (String word : List.of("fig", "banana", "kiwi")) {
    if (word.length() > longest.length()) {
        longest = word;
    }
}
System.out.println(longest);  // → banana
```

## Common slips

- It's a colon, not `in`: `for (String word : words)`.
- Declare the item's type: `for (word : words)` doesn't compile. `var` works too.
- Declare a total before the loop. One declared inside starts over for every item.
- Giving the loop variable a new value doesn't change the list.
- Adding to or removing from the list inside the loop is a **concurrent modification** error.
