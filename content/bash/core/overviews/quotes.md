`name=value` sets a variable, and `"$name"` uses it. Without the quotes, Bash splits the value at
spaces and treats `*` and `?` as file patterns.

## Forms

```bash form
name="some text"
echo "$name"
echo "${name}_suffix"
echo 'exactly $this'
```

## Examples

```bash
city="New York"
echo "I live in $city."
# → I live in New York.

title="a    b"
echo "$title"   # → a    b
echo $title     # → a b
```

Braces show where the name ends:

```bash
file="report"
echo "${file}_old"   # → report_old
echo "$file_old"     # →
```

Single quotes keep everything as it is:

```bash
echo 'Lamp: $5'    # → Lamp: $5
echo "Lamp: \$5"   # → Lamp: $5
```

## Common slips

- No spaces around `=`. `name = "Ana"` runs a command called `name`.
- Set it with `name=`, use it with `$name`.
- Quote every `"$name"` unless you want it split. File names often have spaces.
- Variables don't work inside single quotes.
