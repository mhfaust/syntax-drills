`${name...}` changes a value while using it. The variable itself stays the same.

## Forms

```bash form
${name:-default}   # default if empty or not set
${name#start}      # cut the shortest match off the start
${name##start}     # cut the longest match off the start
${name%end}        # cut the shortest match off the end
${name%%end}       # cut the longest match off the end
${name/old/new}    # replace the first match
${name//old/new}   # replace every match
${#name}           # number of characters
```

## Examples

```bash
name=""
echo "Hello, ${name:-friend}"   # → Hello, friend
name="Ana"
echo "Hello, ${name:-friend}"   # → Hello, Ana
```

```bash
path="/home/ana/photo.tar.gz"
echo "${path##*/}"    # → photo.tar.gz
echo "${path%/*}"     # → /home/ana
echo "${path%.gz}"    # → /home/ana/photo.tar
echo "${path%%.*}"    # → /home/ana/photo
```

```bash
title="a big day"
echo "${title// /-}"   # → a-big-day
echo "${title/ /-}"    # → a-big day
echo "${#title}"       # → 9
```

## Common slips

- `#` cuts from the start and `%` from the end. On a US keyboard, `#` is left of `$` and `%` is
  right of it.
- `*` stands for anything: `##*/` cuts everything up to the last `/`.
- With one `/`, only the first match is replaced.
- `${name-default}` without the `:` keeps an empty value.
- Nothing is saved. To keep the result, set a variable: `base=${file%.txt}`.
