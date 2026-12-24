An exception stops the code that threw it. `catch` handles it, and `finally` runs either way.

## Forms

```java form
try {
    statement();
} catch (ExceptionType e) {
    statement(e.getMessage());
} finally {
    cleanUp();
}

try (Type resource = new Type()) {
    statement(resource);
}

throw new ExceptionType("message");
```

## Examples

```java
int count;
try {
    count = Integer.parseInt("twelve");
} catch (NumberFormatException e) {
    count = -1;
}
System.out.println(count);  // → -1
```

```java
int half(int n) {
    if (n % 2 != 0) {
        throw new IllegalArgumentException("odd: " + n);
    }
    return n / 2;
}

half(8);  // → 4
String problem = "";
try {
    half(7);
} catch (IllegalArgumentException e) {
    problem = e.getMessage();
} finally {
    problem += "!";
}
System.out.println(problem);  // → odd: 7!
```

```java
class Log implements AutoCloseable {
    void write(String text) {
        System.out.println(text);
    }

    public void close() {
        System.out.println("closed");
    }
}

try (Log log = new Log()) {
    log.write("saved");
}
```

## Common slips

- `catch` needs a type and a name: `catch (IOException e)`.
- Catch the narrowest type you can handle. `catch (Exception e)` also hides bugs.
- A variable declared inside `try` can't be used after it. Declare it before.
- It's `throw new SomeException(...)`. Leaving out `new` doesn't compile.
- Checked exceptions, such as `IOException`, must be caught or listed: `void load() throws
IOException`. Unchecked ones, such as `IllegalArgumentException`, don't have to be.
- Put the narrower `catch` first. After a wider one, it can never run.
