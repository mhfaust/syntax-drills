`for` runs its body once for each word or file. `while` runs as long as a command succeeds, which
is how you read a file line by line.

## Forms

```bash form
for name in word_1 word_2; do
  command "$name"
done

for file in *.txt; do
  command "$file"
done

for (( i = 1; i <= last; i++ )); do
  command "$i"
done

while IFS= read -r line; do
  command "$line"
done < file.txt
```

## Examples

```bash
for color in red green; do
  echo "$color"
done
# → red
# → green

for n in {1..3}; do echo "$n"; done
# → 1
# → 2
# → 3
```

A file pattern keeps names with spaces whole:

```bash
touch "my list.txt" notes.txt
for file in *.txt; do
  echo "File: $file"
done
# → File: my list.txt
# → File: notes.txt
```

`IFS=` keeps spaces at the start and end of a line, and `-r` keeps backslashes:

```bash
printf 'wash up\n  dry\n' > tasks.txt
while IFS= read -r line; do
  echo "[$line]"
done < tasks.txt
# → [wash up]
# → [  dry]
```

## Common slips

- It's `for name in`, without a `$`. Inside the loop, use `"$name"`.
- `do` needs a `;` or a new line before it, and the end is `done`.
- `{1..$last}` doesn't count, because braces are handled before variables. Use
  `for (( ... ))`.
- `for file in $(ls)` breaks names with spaces. Use `for file in *`.
- If no file matches, the loop runs once with the pattern itself.
