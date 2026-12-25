`$(command)` is replaced by what the command prints. `$((...))` is replaced by the result of a
calculation, and `((...))` calculates without printing anything.

## Forms

```bash form
name=$(command argument)
echo "Text: $(command)"
name=$((a + b))
((name += 1))
```

## Examples

```bash
printf 'Ana\nBen\n' > names.txt
first=$(head -n 1 names.txt)
echo "$first"                          # → Ana
echo "Last: $(tail -n 1 names.txt)"    # → Last: Ben
```

Variables need no `$` inside a calculation:

```bash
width=4
height=3
echo $((width * height))   # → 12

((width += 2))
((height++))
echo "$width $height"      # → 6 4
```

Bash only has whole numbers, so division drops the rest:

```bash
echo $((7 / 2))   # → 3
echo $((7 % 2))   # → 1
```

## Common slips

- `area=width*height` stores that text. Calculating needs `$((...))`.
- `count+=1` adds the character `1` to the end, so 5 becomes 51. Use `((count += 1))`.
- `$(...)` runs a command, and `$((...))` calculates.
- Put `"$(...)"` in quotes, like a variable, or its output is split at spaces.
- `$(...)` drops line breaks at the end of the output.
