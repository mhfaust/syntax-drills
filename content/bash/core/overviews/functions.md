A function is called like any other command. Its arguments are `$1`, `$2` and so on, and `"$@"` is
all of them.

## Forms

```bash form
name() {
  local variable=$1
  command "$variable"
}
name "argument 1" "argument 2"
```

## Examples

```bash
greet() {
  echo "Hello, $1!"
}
greet "Ana"      # → Hello, Ana!

show_all() {
  echo "$# arguments"
  for item in "$@"; do
    echo "$item"
  done
}
show_all "a b" c
# → 2 arguments
# → a b
# → c
```

A function succeeds or fails like its last command, or as `return` says:

```bash
is_even() {
  (( $1 % 2 == 0 ))
}
if is_even 4; then echo yes; fi    # → yes

need() {
  if [[ ! -f $1 ]]; then
    echo "missing: $1"
    return 1
  fi
}
need nothing.txt || echo failed
# → missing: nothing.txt
# → failed
```

`$(...)` gets the text a function prints:

```bash
double() {
  local result=$(( $1 * 2 ))
  echo "$result"
}
echo "$(double 4)"    # → 8
```

## Common slips

- The parentheses in `greet()` are always empty. Arguments are `$1`, `$2`.
- Call it without parentheses or commas: `greet "Ana"`.
- Without `local`, a variable changes the one outside with the same name.
- `return` only sets success (0) or failure (1 to 255). To give back text, print it.
- `"$@"` needs its quotes, or arguments with spaces are split.
