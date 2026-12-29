# How Bash thinks

In most languages, a line of code is an expression, and text needs quotes. In Bash it's the other
way around: **a line is a command and some words**, and everything is text already. The symbols are
for the moments when you want something other than plain text.

```bash
echo hello world   # → hello world
```

`echo` is the command. `hello` and `world` are two words handed to it. There are no quotes because
none are needed, and no commas or parentheses because spaces do that job.

## What happens to a line

Before a command runs, Bash rewrites its line. The order explains most surprises:

1. **Split the line into words** at the spaces, except inside quotes.
2. **Expand braces:** `{1..3}` becomes `1 2 3`.
3. **Insert values:** `$name`, `$(command)` and `$((2 + 3))` are replaced by their results.
4. **Split again**, but only values that were inserted without quotes.
5. **Match file names:** an unquoted `*.txt` becomes the files that match.
6. **Run it.** The first word is the command and the rest are its arguments.

The command only sees the result. `echo` never knows that you wrote `$name`.

## Seeing the words

This small function prints each word it's given in brackets. Paste it into a terminal whenever a
line confuses you, and put `show` where the command was:

```bash
show() { printf '[%s]' "$@"; echo; }

file="my notes.txt"
show $file       # → [my][notes.txt]
show "$file"     # → [my notes.txt]
```

Without quotes, step 4 splits the value, so `rm $file` would try to delete two files, `my` and
`notes.txt`. That's why the usual advice is to quote every variable.

File names are filled in the same way, by Bash and not by the command:

```bash
show() { printf '[%s]' "$@"; echo; }

touch a.txt b.txt
show *.txt       # → [a.txt][b.txt]
show "*.txt"     # → [*.txt]
```

## Which quotes to use

- **Double quotes** keep a value in one piece. `$` still works inside them.
- **Single quotes** keep everything exactly as typed. Nothing is replaced.
- **No quotes** lets Bash split the value and match file names. Use it when you want that.

Quotes don't make something a string, since it already was one. They only switch off some of the
steps above, so they can start and stop in the middle of a word:

```bash
name="Ana"
echo "Hi, $name. "'You owe $5.'   # → Hi, Ana. You owe $5.
```

## What each bracket does

A `$` in front means "put the result here". Without it, there's no text to insert, only a success
or a failure.

| Syntax           | What it does                                   |
| ---------------- | ---------------------------------------------- |
| `${name}`        | inserts a variable                             |
| `$(command)`     | runs a command and inserts what it prints      |
| `$((2 + 3))`     | calculates and inserts the result              |
| `((n > 3))`      | calculates, and succeeds if the result isn't 0 |
| `[[ -f $path ]]` | tests text or files, and succeeds if it's true |
| `{1..3}`         | becomes several words                          |
| `name=(a b)`     | makes an array                                 |

Apart from arrays, parentheses run or calculate. Curly braces after a `$` are about a variable.

## Why the spaces matter

Bash finds words by their spaces, so a space can change what a line means:

- `name="Ana"` sets a variable. `name = "Ana"` runs a command called `name` with two arguments.
- `[[ -f $path ]]` works. `[[-f $path ]]` looks for a command called `[[-f`.

## `if` runs a command

There's no true or false in Bash. Every command finishes with a number, where **0 means success**
and anything else means failure. `if` runs a command and checks that number:

```bash
printf 'milk\neggs\n' > list.txt

if grep -q "eggs" list.txt; then
  echo "On the list"
fi
# → On the list
```

`[[ ... ]]` and `(( ... ))` fit in the same place because they also succeed or fail. `&&` runs the
next command after a success, and `||` runs it after a failure:

```bash
[[ -f list.txt ]] || echo "No list yet"   # → No list yet
```

## Reading nested code

Start with the **innermost** brackets, replace them with their result, and work outward. Quotes
inside `$( )` start fresh, so they don't end the ones outside.

### Example 1: a name inside a command inside a variable

```bash
file="docs/trip plan.txt"
name="$(basename "${file%.txt}" | tr ' ' '-')"
echo "$name"   # → trip-plan
```

1. `${file%.txt}` cuts off `.txt`, which leaves `docs/trip plan`.
2. `basename "docs/trip plan"` prints the part after the last slash: `trip plan`.
3. `tr ' ' '-'` gets that through the pipe and prints `trip-plan`.
4. `"$( ... )"` inserts that output, so what's left is `name="trip-plan"`.

### Example 2: a command inside a test

```bash
printf 'ok\nerror\nerror\n' > app.log

if (( $(grep -c "error" app.log) > 1 )); then
  echo "Several errors"
fi
# → Several errors
```

1. `grep -c "error" app.log` prints how many lines match: `2`.
2. `$( ... )` inserts it, which leaves `(( 2 > 1 ))`.
3. That succeeds, so `if` runs its body.

### Example 3: a default that is another command's output

```bash
printf 'Lima\nOslo\n' > cities.txt
city=""
echo "Going to ${city:-$(head -n 1 cities.txt)}"   # → Going to Lima
```

1. `city` is empty, so `:-` uses what comes after it.
2. `$(head -n 1 cities.txt)` prints the first line: `Lima`.
3. `echo` gets one word, `Going to Lima`.

## When you're writing it

Go the other way. Get the innermost command working by itself, wrap it in `"$( ... )"`, and add one
layer at a time. If it gets hard to read, give a step its own variable. Example 1 is easier to
follow like this:

```bash
file="docs/trip plan.txt"
base="$(basename "$file")"
base="${base%.txt}"
echo "${base// /-}"   # → trip-plan
```
