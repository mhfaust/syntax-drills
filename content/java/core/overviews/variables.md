A variable has a type and a name. The type is fixed, and the compiler checks every value you
put in it.

## Forms

```java form
int name = value;
double name = value;
boolean name = true;
String name = "text";
var name = value;
name = newValue;
```

## Examples

```java
int count = 3;
count += 2;  // → 5
double price = 4.5;
String label = "total: " + count;  // → "total: 5"
boolean cheap = price < 5;  // → true
var city = "Oslo";  // → "Oslo"
```

```java
int total = 7;
int half = total / 2;  // → 3
double exact = (double) total / 2;  // → 3.5
int whole = (int) 3.9;  // → 3
int parsed = Integer.parseInt("42");  // → 42
```

## Common slips

- Every statement ends with `;` (**missing semicolon**).
- `int / int` drops the decimals, even when you store the result in a `double`. Convert one
  side first: `(double) total / count`.
- Text needs double quotes. Single quotes are for one `char`, such as `'a'`.
- It's `String` with a capital S, but `int`, `double` and `boolean` in lower case.
- Putting a `double` in an `int` is a **type mismatch**, unless you convert it with `(int)`.
