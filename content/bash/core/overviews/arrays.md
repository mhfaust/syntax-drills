An array holds a list of values, so items with spaces stay whole. `"${name[@]}"` gives all of them,
each as a word of its own.

## Forms

```bash form
name=("item one" "item two")
name+=("another item")
echo "${name[0]}"
echo "${#name[@]}"
for item in "${name[@]}"; do
  command "$item"
done
```

## Examples

```bash
cities=("New York" "Oslo")
cities+=("Lima")
echo "${cities[0]}"      # → New York
echo "${#cities[@]}"     # → 3

for city in "${cities[@]}"; do
  echo "- $city"
done
# → - New York
# → - Oslo
# → - Lima
```

A pattern in the parentheses collects file names:

```bash
touch "my list.txt" notes.txt
files=(*.txt)
echo "${files[0]}"       # → my list.txt
```

## Common slips

- Items are separated by spaces, not commas.
- `$cities` is only the first item. All of them are `"${cities[@]}"`.
- Without the quotes, `${cities[@]}` splits `New York` in two.
- `cities+="Lima"` adds the text to the first item. A new item needs parentheses.
- `${#cities}` is the length of the first item. The number of items is `${#cities[@]}`.
