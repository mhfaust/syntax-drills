`if` runs a command and checks whether it succeeded. `[[ ... ]]` is a command that tests text and
files, and `(( ... ))` compares numbers.

## Forms

```bash form
if [[ $name == "text" ]]; then
  command_1
elif (( count > 10 )); then
  command_2
else
  command_3
fi
```

Tests on files and text:

```bash form
[[ -f $path ]]         # is a file
[[ -d $path ]]         # is a folder
[[ -e $path ]]         # exists
[[ -z $text ]]         # is empty
[[ -n $text ]]         # isn't empty
[[ $text == *.txt ]]   # matches a pattern
[[ ! -f $path ]]       # not
[[ -f $a && -f $b ]]   # both
```

## Examples

```bash
touch notes.txt
if [[ -f notes.txt ]]; then
  echo found
fi
# → found

count=12
if (( count > 9 )); then
  echo many
else
  echo few
fi
# → many
```

A pattern only works without quotes:

```bash
file="photo.png"
if [[ $file == *.png ]]; then echo image; fi      # → image
if [[ $file == "*.png" ]]; then echo image; fi
```

## Common slips

- Put spaces inside the brackets: `[[ -f $path ]]`, not `[[-f $path]]`.
- `then` needs a `;` or a new line before it.
- It's `elif`, and the end is `fi`.
- `[[ 12 > 9 ]]` compares text, where `1` comes before `9`. Use `(( 12 > 9 ))`.
- The older `[ ... ]` needs quotes around every variable. `[[ ... ]]` doesn't.
