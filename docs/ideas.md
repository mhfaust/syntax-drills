# Ideas

Improvements to consider later. Nothing here is planned or built yet.

## Resuming a session after a reload

A session lives only in memory, so closing or reloading the tab (paused or not) loses the
rest of it. Recorded attempts are kept. Resuming would mean storing the session id, its
entries and the session clock, and picking up at the next exercise.

## Priming a session with overviews

Show the relevant overviews before a session starts, so the learner is primed for it.
Reuses the skill overview cards (`content/python/core/overviews/`, rendered by
`src/app/reference/Markdown.tsx`).

- Prime the new skill, not the review skills. Reviews only strengthen memory when the
  learner has to pull the syntax out of their own head. Reading the card a minute before a
  review turns recall into copying from short-term memory: pass rates go up, the scheduler
  wrongly concludes the skill is well known, and it spaces it out too far.
- The session's skills aren't fully known up front, since `pickNext` chooses one exercise
  at a time. But the new skill can be predicted from the learner's state at session start,
  and so can the most overdue reviews.
- Likely UI: a "today's session" screen before the clock starts, rather than a panel
  during the session (that would compete with the editor and use up session time). It
  shows the new skill's overview in full and lists review skills by name only. Start
  begins the countdown.
- Review skills' overviews are available after an attempt instead: the skill names on a
  finished or missed exercise open them (`src/app/session/SkillDrawer.tsx`).
- Maybe keep the new skill's card open during its first copy/fill exercises, then hide it
  once the intro exercises are done.
- Skills made of method names, such as string methods, would gain most: the names are pure
  recall, which is where a primer helps.

## Interrupting Python without restarting

On a timeout, `PythonRuntime.grade()` terminates the worker and boots Pyodide again. Pyodide
can interrupt running code instead: `pyodide.setInterruptBuffer()` takes a
`SharedArrayBuffer`, and writing `2` (SIGINT) to it from the main thread raises
`KeyboardInterrupt` at the next bytecode, keeping the worker alive. This needs
`SharedArrayBuffer`, which needs cross-origin isolation (COOP `same-origin` and COEP
`require-corp` headers on every response), and that limits what can be loaded from other
origins. Keep `terminate()` as the fallback for code stuck outside the interpreter loop.

## When nothing is due

Sessions can be 5, 10 or 20 minutes (2, 5 or 10 on a single skill), and short ones invite several sessions a day. Reviews
come due over days, not hours, so after the first session or two of the day there is
little left to review. Once the day's new skills (two at most) are in, a session falls
back to "ahead" practice, which does little for memory and tells the scheduler little.
The same can happen within one 20-minute session.

- On home, when nothing is due and no new skill is left for today, say the learner is
  caught up, and let them start anyway. Home already shows the due count; this adds the
  daily new-skill cap to it.
- Possibly the same inside a session, at an exercise boundary once only ahead practice is
  left: offer to end early. It interrupts the countdown, so home may be enough.

## Per-exercise strip in a session

The mockup also shows a strip of segments under the practice exercise, one per exercise
done this session, colored by result (fluent, correct but slow, missed). The session hook
already sees each result; it would need to keep the list and expose it to the screen.

## More progress charts

The Progress screen (`src/app/progress/`) has skills by stage, sessions and speed. Other
charts that could join it, all derivable from `buildProgress` or the replay it does:

- **Skill timeline**: one row per skill with a segment for each stage, which also shows
  skills that dropped back a stage after a miss.
- **Typing speed over time**: the characters-per-second estimate from `updateTypingSpeed`.
- **Looking ahead**: reviews coming due over the next 14 days, and how likely each skill
  is to be remembered now, both from the scheduler's review cards.

## A second language (Java)

Java has 23 skills so far (see [architecture.md](architecture.md#java)). Next, roughly in order:

- JUnit tests
- the Selenium skills below, which are low priority

### Running and grading Java in the browser

The runtime uses CheerpJ 5.1 with Java 25. In desktop Chrome it graded 540 exercises in a row
correctly (December 2026).

- **CheerpJ** (OpenJDK in WebAssembly) includes the real `javac`. First visit: 5-9 s to the
  first graded exercise and a 14 MB download; about 3 s once cached. After that an exercise
  usually takes 30-70 ms.
- **Reuse one compiler.** Creating a new `javac` task per exercise breaks after about 70 of
  them (a CheerpJ JIT failure), which a long session reaches. `Compiler.java`
  reuses one through javac's internal `JavacTaskPool`, which `cheerpjWorker.ts` unlocks with a system
  property. The compiler can remember classes from earlier exercises, so each one gets a
  wrapper class with a new name. CheerpJ still logs a few "JIT failure" warnings; no grade was affected.
- **Runtime errors lack detail**: no line numbers, no messages such as "Index 1 out of
  bounds", and runaway recursion arrives as `ArithmeticException`. The harness tracks lines and
  recognizes recursion itself, and explains the common exceptions in general terms.
- **License**: free for personal and hobby use from CheerpJ's CDN, with a "Built with
  CheerpJ" credit when published. Self-hosting needs a paid license.
- Not tested: Safari, Firefox, slow connections, code that uses up memory.

Alternatives considered:

- **TeaVM-based in-browser javac**: lighter, compiles to JS, but an older language level
  and less faithful errors.
- **A small server** (own JVM service, or Judge0 / Piston): exact Java, any version, but
  it ends the local-first, no-backend design.

Possible improvements:

- Keep a second worker warm, so a hang the guards can't catch costs about 0.24 s instead of
  3 s (at the cost of memory).

### Engine assumptions

- Typing speed is learned per language (state replays per language). Probably right, but
  someone who has practiced Python still starts Java with a cold estimate.
- Java boilerplate inflates target times, and in an IDE most of it is never typed. Decide
  whether fixed scaffolding (class shells, imports) is read-only like `setup` or counts
  toward `targetChars`.
- Java idiom flags, to go with the skills that teach the idioms.

### Content and tooling

- The editor doesn't close brackets by itself. Java leans on that more than Python does.
- Selenium skills: a harness-provided fake `WebDriver`, `By` and `WebElement` that compile
  and record calls, so exercises like `driver.findElement(By.id("submit")).click()` or a
  `WebDriverWait` with `ExpectedConditions` are graded by comparing call logs, with no real
  browser. Also JUnit/TestNG annotations and assertions, try/catch around
  `NoSuchElementException`, and streams over lists of `WebElement`s.

## More SQL

SQL has 20 skills so far (see [architecture.md](architecture.md#sql)). Next, roughly in order:

- dates. The functions differ between databases, so only the standard parts.

Possible improvements:

- **Flag SQL that only SQLite accepts**, such as a column alias in `WHERE` or a selected column
  that isn't grouped. It passes today, and catching it needs a SQL parser.
- **PostgreSQL syntax.** SQLite can't run most of it, so it would need another database in the
  browser.

## More Bash

Bash has 8 skills so far (see [architecture.md](architecture.md#bash)). Next, roughly in order:

- `case`
- `set -euo pipefail` and exit statuses, with `&&` and `||`
- reading options and arguments in a script: `shift`, `getopts`, `"${1:?message}"`
- here-documents and here-strings
- associative arrays, `mapfile` and `${name^^}`, which need bash 4 or later to check

Start with the shell language rather than `grep`, `sed` and `awk`: their flags differ between macOS
and Linux, and just-bash supports only some of them.

What just-bash 3.6.5 does differently from real bash:

- **Missing**: `trap`, `select`, and `xargs -I{}`. `xargs -n1` fails, but `-n 1` is fine.
- `&` runs the command to completion before moving on.
- An unset variable under `set -u` exits with 1, where real bash gives 127.
- `"${!name[@]}"` gives the value instead of 0 when `name` isn't an array.

## More JavaScript

JavaScript has 30 skills so far (see [architecture.md](architecture.md#javascript)). Next, roughly in
order:

- regular expressions: `test`, `match`, `replace` with groups
- generators and iterators
- dates and `Intl` formatting
- modules (`import` and `export`), which need another way to run the code
- the DOM and events, which need a page, since a worker has none

## More TypeScript

TypeScript has 26 skills (see [architecture.md](architecture.md#typescript)). Three advanced ones are left:
mapped types, conditional types with `infer`, and template literal types.

Left out on purpose: `enum`, namespaces and parameter properties, which generate code instead of only
adding types. Decorators and overloads are less common. `import type` and `.d.ts` files need several files.

TypeScript 7.1 also has a WebAssembly build. In December 2026 it was experimental and 58 MB unpacked.

## More Node.js

Node.js has 7 skills: files, reading line by line, paths, folders, arguments and environment, URLs and
`EventEmitter` (see [architecture.md](architecture.md#nodejs)). Next, roughly in order:

- streams beyond reading lines, and `pipeline`, which need a larger stand-in, and a run that waits for them
- `http` request handlers, called with made-up requests, since there is no network

`Buffer` and `util.promisify` matter less now, so a mention in an overview is probably enough.

Not possible in a browser worker: `child_process`, `worker_threads`, `cluster` and real servers.

## Modules for libraries

FastAPI, React and other libraries that build on a language the app already has, as Node.js and TypeScript
do now. Each would be a module of its own.

- **Choosing which modules to show** comes first, so the list stays short however many there are. Removing one
  only hides it: its history is kept.
- **Suggesting them.** Once there are several, suggest a library to someone practicing its base language, such
  as FastAPI to someone who knows most of Python. Each module would have to name its base language, which
  nothing records today.
- **Running them** is the open question for each one. React needs a page, or a stand-in for one, since a
  worker has no DOM. FastAPI has to work in Pyodide, with made-up requests, since there is no network.

## A zsh module

It would come after Bash, and could share its generators and grading.

### Running zsh in the browser

**[zsh-wasm](https://github.com/brandonzylstra/zsh-wasm)** (0.6.0, permissive licenses) is the
real zsh 5.9 compiled to WebAssembly, with real `sed`, `awk` and coreutils. Not run yet; this
is from its README:

- **Size**: about 610 KB gzipped. It runs in its own Web Worker.
- **No subprocesses**: variables set inside `$(...)` or a pipeline stage leak out, `exit` in a
  pipeline ends the whole script, `<(...)` doesn't work and `&` runs in the foreground.
- **Partly imitated tools**: `grep`, `find` and `xargs` are zsh functions with fewer flags.
- **Browser only**: `npm run validate-content` can't use it in Node. It could check solutions
  with a local zsh, as Java does with a local JDK, but that wouldn't catch the differences above.
- **Young**: first published in May 2026.

Try it in a browser before writing any zsh content.

### Content

- Zsh skills can concentrate on what differs from bash: unquoted variables aren't split into
  words, arrays start at 1, a glob with no match is an error, and glob qualifiers such as
  `*(.)`.
- Undecided: whether zsh is a language of its own, which would repeat the shared skills and
  learn them from scratch, or only the differences, for people who already know bash.
