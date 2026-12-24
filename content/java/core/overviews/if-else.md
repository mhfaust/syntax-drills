`if` runs a block when its condition is `true`. The condition must be a `boolean`.

## Forms

```java form
if (condition) {
    statement();
} else if (otherCondition) {
    statement();
} else {
    statement();
}
```

## Examples

```java
int score = 12;
String result;
if (score >= 20) {
    result = "great";
} else if (score >= 10) {
    result = "pass";
} else {
    result = "fail";
}
System.out.println(result);  // → pass
```

```java
String text = null;
boolean missing = text == null || text.isEmpty();  // → true
int age = 30;
boolean adult = age >= 18 && age < 65;  // → true
boolean other = !adult;  // → false
```

## Common slips

- The condition goes in parentheses: `if (x > 3)`.
- `=` assigns and `==` compares. `if (x = 3)` is a **type mismatch**.
- A number or a string isn't a condition. Write `count != 0` or `!text.isEmpty()`.
- `&&` and `||` stop as soon as the answer is known, so check for `null` first.
- A variable set in only some branches is **uninitialized** afterwards. Give it a value in
  every branch.
