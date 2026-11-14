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
- Show review skills' overviews after an attempt instead, especially after a miss or
  reveal, when they help most and don't spoil recall.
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

## Choosing a session length

Let the learner pick a 5-, 10- or 20-minute practice session instead of the fixed 10.

- Cheap to build: `SESSION_LENGTH_MS` in `src/core/engine/engine.ts` is read only by
  `useDrillSession.ts` (to end the session) and `SessionScreen.tsx` (for the countdown).
  Pass the length in from the home screen, and fix the "10-minute" copy in
  `HomeScreen.tsx`, the README and `docs/architecture.md`.
- The scheduler and exercise selection don't depend on session length, so nothing in the
  learning model has to change.
- Open question: `MAX_NEW_SKILLS_PER_SESSION` counts per session, so two 5-minute
  sessions would introduce two new skills a day. A per-day cap would keep new material
  arriving at the same pace however the time is split.
- Tradeoffs: in 5 minutes the two warm-ups and a new skill's intro (up to 6 exercises)
  leave little time for review. In 20 minutes the due reviews may run out, and the
  session falls back to "ahead" practice, which is worth less.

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

Motivation: re-learning Java to maintain a Selenium test suite. The core is already
language-neutral (namespaced ids and error classes, the `LanguageRuntime` port, attempts
listed by language, `app/editor/languageModes.ts`, room for `languages/java/` in the
dependency rules). The Python-only parts are the composition root, the template format,
`scripts/validate-content.ts` and the "Starting Python…" string in `SessionScreen.tsx`.
Rough order: spike the runtime, split services, make templates language-neutral, then
write the Java runtime and content.

### Running and grading Java in the browser

The biggest open question; prototype it first, measuring cold start and grading time per
exercise in a Web Worker.

- **CheerpJ** (OpenJDK in WebAssembly): real `javac` and JVM, so faithful behavior and
  errors, but a large download and slow cold start. Check its license terms.
- **TeaVM-based in-browser javac**: lighter, compiles to JS, but an older language level
  and less faithful errors.
- **A small server** (own JVM service, or Judge0 / Piston): exact Java, any version, but
  it ends the local-first, no-backend design.
- Timeouts cost more: the Python runtime terminates its worker on an infinite loop, which
  is cheap to restart. Restarting a JVM in WebAssembly may take seconds, and the next
  exercise then pays for a cold `javac` too. Neither JS nor Java can stop a running loop
  from outside (`Thread.stop()` throws since JDK 20 and `Thread.interrupt()` is
  cooperative), so the only built-in fix is killing the worker.
- Loop guards instead of restarts: before compiling, rewrite the learner's source (with the
  `java-parser` already needed for structural checks) so every loop body calls a guard
  that throws after N iterations or a deadline. Runaway recursion already ends in
  `StackOverflowError`. Restarting then becomes a rare fallback. Other mitigations: keep a
  spare runtime warm to swap in (costs memory), and time compile and run separately so a
  slow cold `javac` isn't taken for an infinite loop.
- Target the Java version the Selenium suite uses (11, 17 or 21?); `var`, records, switch
  expressions, text blocks and newer collection methods depend on it.

### Templates and checks

Python templates are Python throughout: `generate:` runs in Python, `{{x!r}}` renders a
Python literal, `check: { vars: [...] }` reads top-level variables, and
`require: ['node:For']` inspects Python's syntax tree. For Java:

- No top-level statements: the harness wraps learner code in a method and appends code
  that captures the variables named in `vars`.
- Decide whether declared types matter (`int total = 0;` vs `var`), and whether checks
  compare types as well as values.
- Structural checks need a Java parser, e.g. the `java-parser` npm package in JS, which
  avoids a JVM round trip.
- Generators: preferred direction is one TypeScript generator producing plain values, with
  a literal renderer per language (`{{items!py}}` → `['a', 'b']`,
  `{{items!java}}` → `List.of("a", "b")`). That makes the template format shared rather
  than per language. The alternatives are generators in Java (heavy) or keeping them in
  Python (loads Pyodide just to make Java exercises).

### Shared and per-language services

`AppServices` is one global bundle with Python wired in eagerly.

- Shared: `learner`, `attempts`, `events`, `clock`. Per language: `content`, `engine`,
  `runtime`.
- The composition root holds a registry, `Record<LanguageId, () => Promise<LanguagePack>>`,
  loaded with dynamic imports, so a Java session never downloads Pyodide and content YAML
  stops being eagerly globbed.
- The `$lang` route's `loader` (`src/app/router.tsx`) loads the pack; `LearnerProvider`
  moves under `$lang`, keyed by language, so each language replays its own attempt log.
- `/` needs a rule: a language picker, or the last language used (localStorage).

### Engine assumptions

- Typing speed is learned per language (state replays per language). Probably right, but
  Java starts with a cold estimate despite existing Python history.
- Java boilerplate inflates target times, and in an IDE most of it is never typed. Decide
  whether fixed scaffolding (class shells, imports) is read-only like `setup` or counts
  toward `targetChars`.
- A catalogue of `java.*` error classes (javac diagnostics map well, e.g.
  `java.missing-semicolon`) and Java idiom flags.

### Content and tooling

- `validate-content.ts` dispatches per language. For Java it can call a real local JDK
  through a child process; make sure that agrees with the browser runtime.
- Overview code blocks become ` ```java ` and ` ```java form `; editor mode from
  `@codemirror/lang-java`. Java leans more on brace auto-closing and auto-indent.
- Selenium skills: a harness-provided fake `WebDriver`, `By` and `WebElement` that compile
  and record calls, so exercises like `driver.findElement(By.id("submit")).click()` or a
  `WebDriverWait` with `ExpectedConditions` are graded by comparing call logs, with no real
  browser. Also JUnit/TestNG annotations and assertions, try/catch around
  `NoSuchElementException`, and streams over lists of `WebElement`s.
