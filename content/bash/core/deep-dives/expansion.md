## How to read one

Every `${...}` has the same three parts: a **name**, a **symbol** that says what to do, and
sometimes a **pattern or text** to do it with. In `${file%.txt}`, that's `file`, `%` and `.txt`.
There's no `$` before the name, because the one outside the braces covers it.

There are only a few kinds:

- `:` followed by `-`, `=`, `+` or `?` is about a missing value
- `#` and `##` cut from the start
- `%` and `%%` cut from the end
- `/` and `//` replace
- `:` followed by a number takes out a piece
- `#` before the name counts characters

## Cutting: one symbol or two

One symbol cuts as little as possible, and two cut as much as possible. The pattern says what to
cut, not what to keep. With `path="/home/ana/photo.tar.gz"`:

| Code          | Cuts            | Leaves                  |
| ------------- | --------------- | ----------------------- |
| `${path#*/}`  | `/`             | `home/ana/photo.tar.gz` |
| `${path##*/}` | `/home/ana/`    | `photo.tar.gz`          |
| `${path%/*}`  | `/photo.tar.gz` | `/home/ana`             |
| `${path%.*}`  | `.gz`           | `/home/ana/photo.tar`   |
| `${path%%.*}` | `.tar.gz`       | `/home/ana/photo`       |

The `*` goes on the side you're cutting away. From the start it's `*/`, "anything, then a slash".
From the end it's `/*`, "a slash, then anything".

If the pattern doesn't match, nothing is cut and there's no error:

```bash
file="notes"
echo "${file%.txt}"   # → notes
echo "${file##*/}"    # → notes
echo "${file##*.}"    # → notes
```

The last line is a trap: `${file##*.}` is the usual way to get an extension, but a name without a
dot gives you the whole name.

## Patterns

These are the patterns that match file names, not regular expressions:

| Pattern  | Matches                             |
| -------- | ----------------------------------- |
| `*`      | any text, even none                 |
| `?`      | exactly one character               |
| `[0-9]`  | one character from the set          |
| `[!0-9]` | one character that isn't in the set |

A dot is only a dot, so `.txt` needs no backslash.

```bash
photo="IMG_2041.png"
echo "${photo#???_}"         # → 2041.png
echo "${photo//[0-9]/x}"     # → IMG_xxxx.png
echo "${photo//[!0-9]/}"     # → 2041
```

The last one replaces with nothing, which deletes every character that isn't a digit.

A pattern can come from a variable. Put quotes around it, so that a `*` or `[` in its value counts as
ordinary text:

```bash
file="song [live].mp3"
ending=" [live].mp3"
echo "${file%"$ending"}"   # → song
echo "${file%$ending}"     # → song [live].mp3
```

The quotes inside the braces don't end the ones outside.

## Missing values

| Code            | If it's missing or empty                  |
| --------------- | ----------------------------------------- |
| `${name:-text}` | gives `text`                              |
| `${name:=text}` | gives `text`, and saves it in `name`      |
| `${name:?text}` | stops the script with `text` as the error |
| `${name:+text}` | gives nothing                             |

`:+` is the opposite of `:-`: it gives `text` only when there **is** a value. That's handy for
something that should only appear sometimes:

```bash
name="Ana"
title=""
echo "Hello, ${title:+$title }$name"   # → Hello, Ana
title="Dr."
echo "Hello, ${title:+$title }$name"   # → Hello, Dr. Ana
```

`:=` saves the default, so you only write it once. The `:` at the start of the line is a command that
does nothing, there to hold the expansion:

```bash
: "${color:=blue}"
echo "$color"   # → blue
```

`:?` suits the top of a script, for something it can't run without:

```bash form
folder="${1:?Usage: backup.sh folder}"
```

Without the colon, only a variable that was never set counts as missing. An empty one is kept:

```bash
name=""
echo "[${name:-none}]"   # → [none]
echo "[${name-none}]"    # → []
```

## Taking out a piece

`${name:start:length}` counts from 0. Leave out the length to take the rest:

```bash
date="2026-03-15"
echo "${date:0:4}"    # → 2026
echo "${date:5:2}"    # → 03
echo "${date:5}"      # → 03-15
echo "${date: -2}"    # → 15
```

A negative start counts from the end and needs the space. Without it, `:-2` means "2 if it's
missing".

## Replacing at one end

After the first `/`, a `#` ties the match to the start and a `%` ties it to the end:

```bash
file="txt-notes.txt"
echo "${file/txt/md}"     # → md-notes.txt
echo "${file/%txt/md}"    # → txt-notes.md
echo "${file/#txt/md}"    # → md-notes.txt
```

To change an extension, cutting and adding is easier to read: `"${file%.txt}.md"`.

## Two changes in a row

You can't put one inside the other: `${${file##*/}%.*}` is an error, because a name has to come
first. Use a variable in between:

```bash
file="/home/ana/trip plan.txt"
base="${file##*/}"
base="${base%.*}"
echo "${base// /_}"   # → trip_plan
```

The text after `:-` is different, and can be another expansion:

```bash
nickname=""
name="Ana"
echo "${nickname:-$name}"   # → Ana
```

## A whole array at once

With `[@]`, the change is made to every item:

```bash
files=("a.txt" "my list.txt")
printf '%s\n' "${files[@]%.txt}"
# → a
# → my list
```

## In a real script

Renaming every `.jpeg` file to `.jpg`:

```bash
touch "beach.jpeg" "old house.jpeg"
for file in *.jpeg; do
  mv "$file" "${file%.jpeg}.jpg"
done
printf '%s\n' *
# → beach.jpg
# → old house.jpg
```

Splitting a setting at its `=`. One `#` stops at the first `=`, so the value can contain more:

```bash
line="url=example.com/?page=2"
key="${line%%=*}"
value="${line#*=}"
echo "$key"     # → url
echo "$value"   # → example.com/?page=2
```

## Upper and lower case

`${name^^}` and `${name,,}` change the case, but need bash 4 or later. The bash that comes with macOS
is 3.2, where `tr` does the job:

```bash
name="Ana"
echo "$name" | tr '[:lower:]' '[:upper:]'   # → ANA
```
