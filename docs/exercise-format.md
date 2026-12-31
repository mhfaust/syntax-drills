# A shared exercise format

**Status:** agreed. Java uses it for everything. Five Python templates use it; the other 97 keep
their `generate` blocks, and both ways work side by side.

## Problem

A template's `generate` block is Python, and its placeholders are Python expressions. A Java
exercise would have to load Pyodide just to make up a list of names, and the same data would
be written again for each language.

## The format

Share the data and the template mechanics. Keep the code in each template in its own language.

| Shared, in TypeScript (`src/languages/shared/`)  | Per language                                   |
| ------------------------------------------------ | ---------------------------------------------- |
| Generators: named, seeded, typed                 | `prompt`, `setup`, `solution` and `check` text |
| Placeholders, blanks, target length              | A `literal` function that writes data as code  |
| Kinds of value: text, integer, decimal, list ... | `require` constructs, idioms and grading       |

A template names a generator with `data` instead of writing a `generate` block:

```yaml
- id: list-append
  skills: [list-basics]
  prompt: 'Add {{extra!r}} to the end of `{{label.many}}`.'
  data: list-and-extra
  setup: |
    {{label.many}} = {{items!r}}
  solution: |
    {{label.many}}.<<append>>({{extra!r}})
  check: { vars: ['{{label.many}}'] }
```

`{{x}}` is plain text and `{{x!r}}` is the value as code. A Java template could use the same
data, with only the code around it changing:

```yaml
data: list-and-extra
setup: |
  List<String> {{label.many}} = new ArrayList<>({{items!r}});
solution: |
  {{label.many}}.«add»({{extra!r}});
```

Two rules make this work:

- **Decimals are marked.** JavaScript can't tell `12.0` from `12`, but Python prints them
  differently and Java types them differently. Generators wrap them: `decimal(12)`.
- **Placeholders are names, not expressions.** `{{items[0]}}` becomes a field the generator
  returns, so no language has to evaluate another's code.

## What was tested

The five were picked to cover the awkward cases: a changing variable name, a map of decimals,
tuples, text next to a decimal, and a missing value.

- With the same data, the old and new code gave identical exercises at every level (3,000
  comparisons), and every reference solution passed.
- The 97 other templates still produce exactly what they did.
- The Python writer is checked against Python's own `repr()`.
- In a throwaway test, the same five generators filled in Java templates, and all 100
  exercises compiled and ran on JDK 11.

## Costs

- An author now looks in two files: the template and the generator.
- A converted template gives different data for a given seed. Nothing regenerates old
  exercises from their seeds, and ids and difficulty stay the same, so progress is unaffected.

## Decisions

1. **The other Python templates** stay as they are. Convert one when Java wants the same data.
2. **Blank markers** are chosen by each language. Java uses `«...»`, because `<<...>>` misreads
   a blank ending in a generic type, such as `<<Map<String, List<Integer>>>>`.
3. **Maps in Java** are written as `Map.of(...)`, which has no fixed order and at most 10
   entries. Use it for lookups. An exercise that loops over a map builds a `LinkedHashMap` or
   sorts.
4. **SQL tables** are a type of their own (`Table` in `src/core/model/content.ts`), not another
   kind of value, which Python and Java would each need a way to write. See [Tables](#tables).

## Given code and test code

`setup` is shown to the learner as given, so it's only for code they need. Every name it declares
must be used by the prompt, the solution, or other given code that they use.
`npm run validate-content` fails otherwise.

Code that only the checks use, such as a function that calls the learner's, goes in `testCode`.
JavaScript, TypeScript, Node.js and Java have it. It runs after `setup` and before the answer, and is shown
only after a miss, since the message can mention it. The learner can't see its names, so pick
ones their code won't use. For a single value, write it in the check instead:
`size.apply({{word!r}})`.

## Tables

For languages that query tables, which is only SQL so far.

- **Generators** for tables are listed apart from the others in `generators.ts`, so a Python or
  Java template can't name one. `generateTables` returns the `tables`, and `data` for the
  template's placeholders.
- **Columns have a type**: `integer`, `real` or `text`. It says whether `12` means `12.0`, so
  cells are plain values and don't need `decimal()`. A missing value is `null`.
- **`hiddenRows`** are rows the learner doesn't see, for grading an answer a second time. Put the
  cases there that a wrong query gets away with on the visible rows: missing values, ties, keys
  with no match.
- **`tables` can be empty**, for a query that makes up its own rows, such as counting with
  `WITH RECURSIVE`.
- **`Exercise.tables`** holds the tables to show, with their visible rows only.

## SQL templates

The schema is in `src/languages/sql/sqlTemplate.ts`. A template is one query, with no `setup`:

- `data` is required and names a table generator.
- Blanks are `«...»`, as in Java.
- `check.ordered` compares the order of the rows too, and `check.columnNames` the column names.
  Set them only if the prompt asks for an order or gives the names.
- `check.changes` is for a solution that is an `INSERT`, `UPDATE` or `DELETE`. It compares every table
  afterwards, ignoring row order. The solution must change something, with and without the hidden rows.
- `require` lists keywords the answer must use, such as `WITH` or `OVER`. Set it only if the prompt
  asks for them, since any query with the right rows passes otherwise.
- `traps` lists wrong queries a learner might write. `npm run validate-content` fails if one
  passes on any seed, or can't run at all, since that would test nothing.
- The solution's answer can't depend on the order rows are stored in, or grading stops with an
  error. An `ordered` exercise needs a sort key without ties, or a tiebreaker in the prompt.

## Bash templates

The schema is in `src/languages/bash/bashTemplate.ts`.

- `data` is required and names a generator in `src/languages/shared/shellGenerators.ts`. Those also
  give the `files` in the working folder, and `hidden` cases: other values or files to grade the
  answer with again. Put the cases there that a wrong answer gets away with on the visible data, such
  as spaces, empty values and no matches.
- **Only `setup` and `check.calls` change with the hidden data.** The prompt, the solution and the
  learner's code stay the same, so don't put a value in the solution that a hidden case changes.
- Blanks are `«...»`, as in Java.
- `check` must name something to compare: `stdout`, `stderr`, `files`, `vars` or `calls`. Name only
  what the prompt asks for. `calls` run after the answer, and what each prints and whether it succeeds
  are compared, which is how functions are checked.
- `traps` are wrong answers, as in SQL. A trap must run without an error message.
- Avoid commands whose output differs between macOS and Linux, such as `wc -l`, which pads its
  numbers on macOS.

## JavaScript templates

The schema is in `src/languages/javascript/jsTemplate.ts`. Besides the shared parts:

- Blanks are `«...»`, as in Java. A map is written as an object and a tuple as an array.
- `check.vars` are variables declared at the top level, and `check.calls` are expressions. Calls that
  return a promise need `await`, or the promises themselves are compared. Functions can't be compared,
  so call them.
- To check that something wasn't changed, list it in `check.vars` too.
- `require` lists constructs, such as `method:map`, `new:Set`, `call:setTimeout`, `operator:??`, `const`,
  `static`, `get` or `node:SpreadElement` (the names in the [ESTree](https://github.com/estree/estree) format).
- `traps` are wrong answers, as in SQL. A trap must run without an error.

## TypeScript templates

The schema is in `src/languages/typescript/tsTemplate.ts`. `vars`, `calls`, `stdout`, `traps` and blanks work
as in JavaScript. Besides those:

- `check.accepts` are statements that must compile after the answer, and `check.rejects` statements that
  must not. Each is separate, so they can declare the same names. `calls` must compile too.
- `check.rejects` is required. Include a wrong use of each type the answer writes, and of what a function
  returns. Use the result in `accepts` too, or `unknown` would do as its type.
- Name everything that `accepts`, `rejects` and `calls` use in the prompt.
- `require` lists syntax by its name in `ts.SyntaxKind`, such as `TypeReference` or `ArrowFunction`. Each
  needs a description in `syntax.ts`. `ReturnType` is one of ours: the compiler works out a return type
  that is left out, so require it if the prompt asks for one.
- A solution can't be plain JavaScript, use `any`, or use `import` and `export`.

## Node.js templates

The schema is in `src/languages/node/nodeTemplate.ts`. It has everything a JavaScript template has. Besides that:

- `data` can also name a generator in `shellGenerators.ts` or `nodeGenerators.ts`, which give `files` and hidden
  cases. The second can also give `args` and `env`, which the learner sees as a comment in the given code. Only
  `setup`, `testCode` and `check.calls` change with the hidden data, as in Bash.
- `check.files` compares every file and folder left behind, and `check.exitCode` the exit code.
- `readdir` has no fixed order in Node, so sort what it gives in `check.calls`.
- Imports can be in `setup` or in the solution. If `setup` has one, an answer that repeats it fails.
- `require` can list `function:join`, which both `path.join()` and an imported `join()` count as,
  and `for-await`.
- Expressions in `check` can use only names that `setup` or `testCode` imports or declares, or that the
  prompt asks for.

## Java templates

The schema is in `src/languages/java/javaTemplate.ts`. Besides the shared parts:

- `place` says where the code goes: `body` (the default) is statements inside a method, and
  `members` is methods, fields and types inside a class.
- `check.vars` are variables and `check.calls` are expressions; both are compared with the
  reference solution's. `int` and `long` count as the same, but `2` and `2.0` don't. A
  `check.call` can't be a `void` method.
- `require` lists constructs, such as `method:stream`, `new:ArrayList`, `var`, `modifier:private`, `finally`,
  `try-with-resources` or `node:ENHANCED_FOR_LOOP` (the names in javac's `Tree.Kind`).
- A learner's code shares one outer class with the setup, so private members, including a
  record's fields, can be read directly. To insist on `p.x()`, use `require: ['method:x']`.
- `java.util`, `java.util.function` and `java.util.stream` are already imported.
- Don't check the message of an exception the JVM raises itself (`e.getMessage()` after a bad
  array index): CheerpJ leaves it out.
