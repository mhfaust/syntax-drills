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
- Evidence from use so far: the session that introduced string methods had 5 reveals in
  19 exercises, the most of any session. Method names are pure recall, which is where a
  primer helps most.

## Interrupting Python without restarting

On a timeout, `PythonRuntime.grade()` terminates the worker and boots Pyodide again. Pyodide
can interrupt running code instead: `pyodide.setInterruptBuffer()` takes a
`SharedArrayBuffer`, and writing `2` (SIGINT) to it from the main thread raises
`KeyboardInterrupt` at the next bytecode, keeping the worker alive. This needs
`SharedArrayBuffer`, which needs cross-origin isolation (COOP `same-origin` and COEP
`require-corp` headers on every response), and that limits what can be loaded from other
origins. Keep `terminate()` as the fallback for code stuck outside the interpreter loop.

## When nothing is due

Sessions can be 5, 10 or 20 minutes, and short ones invite several sessions a day. Reviews
come due over days, not hours, so after the first session or two of the day there is
little left to review. Once the day's new skills (two at most) are in, a session falls
back to "ahead" practice, which does little for memory and tells the scheduler little.
The same can happen within one 20-minute session.

- On home, when nothing is due and no new skill is left for today, say the learner is
  caught up, and let them start anyway. Home already shows the due count; this adds the
  daily new-skill cap to it.
- Possibly the same inside a session, at an exercise boundary once only ahead practice is
  left: offer to end early. It interrupts the countdown, so home may be enough.

## Weekly activity on home

The redesign mockup (canvas "Syntax Drills Redesign") has a "This week" card on home: a
bar per day of how many exercises were done, plus streak and fluent rate. All of it can be
derived from the attempt log (`attempts.listAll`), so no new storage is needed; it only
needs a small summary function in `src/core/engine/` and a card on the home screen.

## Per-exercise strip in a session

The mockup also shows a strip of segments under the practice exercise, one per exercise
done this session, colored by result (fluent, correct but slow, missed). The session hook
already sees each result; it would need to keep the list and expose it to the screen.

## More progress charts

The Progress screen (`src/app/progress/`) has skills by stage, sessions and speed. Other
charts that could join it, all derivable from `buildProgress` or the replay it does:

- **Activity calendar**: a grid with one square per day shaded by exercise count, plus a
  streak. A long-range version of the "This week" card above.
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
  reuses one through javac's internal `JavacTaskPool`, which `worker.ts` unlocks with a system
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
  Java starts with a cold estimate despite existing Python history.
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

SQL has 11 skills so far (see [architecture.md](architecture.md#sql)), all about reading data. Next,
roughly in order:

- text, dates and missing values: `LIKE`, `COALESCE`, `ROUND`. Date functions differ between
  databases, so only the standard parts.
- `WITH RECURSIVE`, for counting and for trees such as managers and their teams
- `INSERT`, `UPDATE` and `DELETE`: the grader only allows reading, so these need a way to compare
  tables afterwards

Possible improvements:

- **Flag SQL that only SQLite accepts**, such as a column alias in `WHERE` or a selected column
  that isn't grouped. It passes today, and catching it needs a SQL parser.
- **PostgreSQL syntax.** SQLite can't run most of it, so it would need another database in the
  browser.

## Shell modules (bash and zsh)

Both look feasible (checked December 2026). Bash first, since its runtime is easier to test;
zsh after it.

### Running bash in the browser

**[just-bash](https://github.com/vercel-labs/just-bash)** (3.6.5, Apache-2.0) is a bash
interpreter in TypeScript with an in-memory filesystem and its own `grep`, `sed`, `awk`, `sort`
and so on. Tried in Node only, not yet in a browser:

- **Size**: it has a browser build, whose main file is about 370 KB gzipped.
- **Speed**: about 2 ms for a small `awk | sort | sed` pipeline, including a new shell.
- **Runaway loops**: `while true` stops after about 0.5 s, at a built-in command limit.
- **Worked**: quoting and word splitting, parameter expansion, indexed and associative arrays,
  `[[ =~ ]]`, `case`, functions, `pipefail`, here-strings, `mapfile`, process substitution.
- **Didn't work**: `trap`, `select`, `xargs -I{}`, and `xargs -n1` (`-n 1` is fine). `&` runs
  the command to completion before moving on. An unset variable under `set -u` exits with 1,
  where real bash gives 127.

The main risk is that it isn't real bash, so a learner's valid answer could be marked wrong.
Leave out topics it lacks, and have the validator run every reference solution in real bash 5
as well. macOS comes with bash 3.2, which has no associative arrays, `mapfile` or `${x^^}`, so
bash 5 has to be installed.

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

### Grading

- Compare output, exit code, chosen variables and the files left behind with the reference
  solution's.
- Run again on hidden data, such as filenames with spaces, empty values and no matches. That
  catches missing quotes, which often work on the visible data.

### Content

- First skills: quoting, parameter expansion, tests and `if`, loops, arrays, redirection and
  pipes, functions.
- Start with the shell language rather than `grep`, `sed` and `awk`: their flags differ between
  macOS and Linux, and both runtimes support only some of them.
- Zsh skills can concentrate on what differs from bash: unquoted variables aren't split into
  words, arrays start at 1, a glob with no match is an error, and glob qualifiers such as
  `*(.)`.
- Undecided: whether zsh is a language of its own, which would repeat the shared skills and
  learn them from scratch, or only the differences, for people who already know bash.
