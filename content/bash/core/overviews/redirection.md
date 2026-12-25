A command has two outputs: standard output for results, and standard error for messages. `>` sends
output to a file, and `|` sends it to another command.

## Forms

```bash form
command > file        # write, replacing the file
command >> file       # add to the end
command < file        # read input from a file
command 2> file       # write only errors
command > file 2>&1   # write both
command >&2           # print to standard error
command_1 | command_2
```

## Examples

```bash
echo "one" > log.txt
echo "two" >> log.txt
cat log.txt
# → one
# → two

echo "three" > log.txt
cat log.txt
# → three
```

```bash
printf 'pear\nfig\npear\n' > fruits.txt
sort fruits.txt | uniq
# → fig
# → pear
```

`/dev/null` throws away what is sent to it:

```bash
cat missing.txt 2> /dev/null
echo "still here"
# → still here
```

## Common slips

- `>` empties the file first, even if the command then fails. Use `>>` to add to it.
- `|` goes to a command, and `>` goes to a file.
- `uniq` only drops repeats that are next to each other, so `sort` first.
- `> 2` makes a file called `2`. Standard error is `>&2`.
- Order matters: `2>&1 > file` still shows errors on the screen.
