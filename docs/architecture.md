# Architecture

A local-first browser app. Python and SQL (Pyodide), Java (CheerpJ), Bash (just-bash), JavaScript
(the browser itself), TypeScript (its compiler, then the browser) and Node.js (the browser, with
stand-ins for Node's modules) run in Web Workers;
practice history lives in IndexedDB. There is no backend.

## Module map

```text
src/
  core/                 pure TypeScript: no React, no browser APIs, no Python
    model/              Skill, ExerciseTemplate, Exercise, Attempt, ids
    engine/             scheduling, selection, fluency, placement, summaries
    ports/              interfaces: LanguageRuntime, AttemptStore, IdentityProvider, Clock
    events.ts           domain events + a tiny bus
  languages/pyodide/    the Pyodide worker, shared by every language that runs in it
  languages/shared/     data generators, template rendering, pack loader and worker client
  languages/java/       CheerpJ worker, Java harness (grade), runtime
  languages/sql/        SQL harness (grade, in SQLite), runtime
  languages/bash/       just-bash worker, Bash harness (grade), runtime
  languages/javascript/ JavaScript worker, harness (parse, run, grade), runtime
  languages/typescript/ TypeScript worker, type checker, harness, runtime; runs code with JavaScript's
  languages/node/       Node worker, stand-in modules, harness, runtime; also runs code with JavaScript's
  languages/python/     Python harness (generate + grade), runtime
  adapters/             IndexedDB attempt store, syncing, local identity
  app/                  React UI: landing (the home page), home (a language's Practice
                        screen), session, summary, skills, progress, reference, sync, editor;
                        ui/ has the reusable components, such as Select and Menu;
                        router.tsx maps URLs to screens (TanStack Router)
  composition-root.ts   the one place implementations are wired to ports
server/                 the sync and feedback APIs (see sync-design.md and feedback-design.md)
content/<language>/core/ skills.yaml + templates/*.yaml + overviews/<skill-id>.md
scripts/                validate-content.ts; validation/ has shared and per-language checks
```

## Vocabulary

| Term              | Meaning                                                                                           |
| ----------------- | ------------------------------------------------------------------------------------------------- |
| Skill             | One piece of syntax to learn, e.g. `dict-basics`                                                  |
| Exercise template | An authored exercise family in the content YAML (`ExerciseTemplate`)                              |
| Exercise          | One concrete exercise generated from a template with a seed, at one scaffold level (`Exercise`)   |
| Attempt           | The stored record of one exercise, start to finish                                                |
| Drill / session   | A run of exercises, e.g. a 5-, 10- or 20-minute practice session or the placement test            |
| Session entry     | The engine's in-session record of a finished exercise, used to pick the next one (`SessionEntry`) |

## Dependency rules

Enforced by `npm run boundaries` (dependency-cruiser, see `.dependency-cruiser.cjs`):

| Module                            | May import                                             |
| --------------------------------- | ------------------------------------------------------ |
| `core/`                           | only `core/` (plus pure libraries like ts-fsrs)        |
| `languages/`, `adapters/`         | `core/model` and `core/ports`                          |
| `app/`                            | `core/`; gets implementations through `SharedServices` |
| `app/ui/`                         | only `app/ui/`: props in, callbacks out                |
| `composition-root.ts`, `main.tsx` | anything                                               |

## Languages

The composition root lists each language with a function that imports it, so opening one
language doesn't download another's content or runtime. `createLanguages`
(`src/app/languages.ts`) loads a language the first time its URL is opened, builds its
engine and starts its runtime. The home page needs every language's skills but no runtime, so
it uses `open`, which skips that last step.

- **Shared services** (`SharedServices`): learner, attempt store, events, clock, and the
  languages themselves. **Per language** (`LanguageServices`): content, engine, runtime.
  Screens under `/lang/<language>` get both from `useServices()`.
- **Learner state is per language.** `LearnerProvider` sits under the `lang/$lang` route, keyed by
  language, so switching replays that language's own attempts.
- **A runtime doesn't own its worker.** The composition root creates one `PyodideWorker` and
  passes it to each runtime that needs Pyodide; the worker installs a harness per language
  (`languages/pyodide/workerPyodide.ts`). When one language's code times out, the worker is
  replaced, and calls waiting from another language run again in the new one.

### Security policies

Workers can read the browser's storage, so a Content Security Policy limits where each could send it.
They are all in `src/securityPolicies.ts`.

| Where          | May run                                    | May contact                   |
| -------------- | ------------------------------------------ | ----------------------------- |
| App pages      | its own scripts                            | its own address               |
| Java frame     | its own scripts, CheerpJ's, generated code | its own address and CheerpJ's |
| Python and SQL | its own file, WebAssembly                  | nothing                       |
| JavaScript     | its own file, the learner's with `eval`    | nothing                       |
| TypeScript     | the same as JavaScript                     | nothing                       |
| Node.js        | the same as JavaScript                     | nothing                       |
| Bash           | its own file                               | nothing                       |

- **App pages** carry theirs in a `<meta>` tag, written when the page is built because it names the Java
  address. It allows inline scripts by hash.
- **Workers and the Java frame** get theirs as a header, because a worker ignores its page's policy. The dev
  server sends it, and `vercel.json` has a copy. Another host needs the same headers.
- **Tests** fail if a worker has no policy or `vercel.json` differs. To update it, copy `HEADER_RULES`.
- **Learner code can't load scripts or start workers** either, since each is a request that could carry
  data to the app's address. So each of those workers is built as a single file, and the page downloads
  Pyodide's large files and passes them to its worker (`PyodideWorker.ts`).
- **The dev server is looser**: it serves source files separately, so there the workers may load scripts from
  the app's address. The console shows a blocked connection from each one, which is Vite's live reload.
- **In development** the console also shows one blocked inline script in the Java frame. It comes from Vite's React
  plugin and is harmless.
- Other sites can't show the app in a frame.

### Java

Java 25. Skills that need more than Java 11 say so in their summary.

- **Harness** (`languages/java/harness/src`): Java that compiles the learner's code and the
  reference solution with the real `javac`, runs both and compares the results. It's committed
  as `harness.jar`; run `npm run build-java-harness` after changing it (needs JDK 25). A test fails if the jar is out of date.
- **CheerpJ** runs it in a Web Worker, loaded from CheerpJ's servers (see
  [ideas.md](ideas.md#running-and-grading-java-in-the-browser) for the license and limits).
- **Java has its own address** (`languages/java/runner`), because CheerpJ is another company's script and
  could otherwise read the history saved in the browser. The worker runs in a hidden frame,
  `java-runner.html`, and `JavaFrame` stands in for it in the app.
  - **Locally** the app is at `localhost` and Java at `127.0.0.1`, both from the same server. Opening the
    app itself at `127.0.0.1` works, except for Java.
  - **Hosted**, give one deployment two addresses, and build with `VITE_APP_ORIGIN` and
    `VITE_JAVA_ORIGIN` set to them. Without both, Java doesn't start, so preview deployments have no
    Java.
- **Loops** get a guard call that stops them after 2 seconds, so the JVM survives. What a guard
  can't see, such as an endless stream, is stopped by replacing the frame, and the worker in it, after 4 seconds.
- **Line numbers**: CheerpJ's stack traces have none, so the harness records each line as it
  runs.
- **Tests**: `gradingCases.ts` lists what the grader should say. The tests run it on a local
  JDK 25, found by `findJdk.ts` whatever `java` is on the PATH, and are skipped without one. CheerpJ needs a browser, so it isn't part of `npm run check`.

### SQL

- **SQLite 3.39**, through Python's `sqlite3` in the shared `PyodideWorker`. It adds nothing to
  the download.
- **Grading** (`languages/sql/harness/drill_sql.py`) compares the rows a query returns with the
  solution's, in new in-memory databases. It uses the visible rows, then adds the hidden ones, and
  each time runs again with the rows inserted in reverse. That catches answers that depend on how
  rows are stored, such as a missing `ORDER BY` or an ungrouped column.
- **Changes** (`check.changes`): for `INSERT`, `UPDATE` and `DELETE`, every table's rows afterwards
  are compared instead, with the same hidden rows and reversed order.
- **Queries can only read**, and changes can only touch the exercise's own tables. An authorizer
  refuses everything else, including `PRAGMA`. A slow
  query is stopped after 1 second without restarting the worker.
- **`LIKE` matches case**, as in standard SQL and PostgreSQL. SQLite ignores it by default.
- **Overview cards**: a Markdown table right after its name in backticks can be queried by the
  card's ` ```sql ` examples. `scripts/validation/sql.ts` runs them and compares the rows with the
  `-- → Ana | 20` comments after each query. A change followed by a query shows the table afterwards.
- **Not caught**: SQL that SQLite accepts and other databases don't, such as a column alias in
  `WHERE`, or an ungrouped column that has one value per group.

### Bash

- **[just-bash](https://github.com/vercel-labs/just-bash)**, a bash interpreter in TypeScript with
  files in memory, in a Web Worker of its own. Its version is pinned, since an update could change
  grades. `noZlib.ts` replaces the one Node module it needs, for gzip.
- **Grading** (`languages/bash/harness.ts`) runs the answer and the solution in new shells, with the
  data shown and then with each hidden case. It compares what the template's `check` names: output,
  variables, files, or what calls to a function do. An error message the solution doesn't give
  always fails.
- **Syntax errors** are found before running anything, by parsing the code after an `exit`.
- **Endless loops** stop at 5000 steps, which keeps the worker. `sleep` returns at once.
- **Real bash**: `npm run validate-content` also runs every solution and overview example in the newest
  bash on the computer (`scripts/validation/realBash.ts`), and they must do the same there. It warns
  and skips this without one.
- **bash 3.2**, which macOS comes with, runs everything so far. A skill that needs bash 4 or later,
  such as associative arrays, needs a newer one installed to check it.
- **Overview cards**: each ` ```bash ` block is a script run in an empty folder, and every line it
  prints must be shown with `# → text`.
- **Not caught**: a learner's valid answer that just-bash gets wrong. Known differences are in
  [ideas.md](ideas.md#more-bash).

### JavaScript

- **The browser's own engine** runs the code, in a Web Worker of its own. There is no runtime to
  download, so stopping an endless loop by replacing the worker after 2 seconds is quick.
- **[acorn](https://github.com/acornjs/acorn)** parses the code first (`syntax.ts`). That gives the same
  syntax errors in every browser, finds the constructs a template requires, and spots idioms.
- **Running** (`run.ts`): the setup, the code and the checks become one strict-mode async function, so
  top-level `await` works and nothing is left behind. `console` and `setTimeout` are replaced, to
  collect output and to wait for timers. A promise that never resolves is given up on after 1 second.
- **Not a sandbox**: code can reach what a worker can, such as IndexedDB, though not the network, and could change
  built-ins like `Array.prototype` until the page is reloaded. It only ever runs what the learner typed.
- **Not caught**: `import` and `export` can't run this way, so an answer that uses them is refused.
- **Overview cards**: each ` ```js ` block is a program. `// → text` after a statement shows its value or
  what it prints, and every printed line must be shown (`scripts/validation/javascript.ts`).

### TypeScript

26 skills. The advanced ones that are left are in [ideas.md](ideas.md#more-typescript).

- **Only what TypeScript adds.** JavaScript is a language of its own here, so `validate-content` fails a
  solution that is also plain JavaScript.
- **Two versions of TypeScript.** Answers are checked by TypeScript 6 (`typescript-js` in `package.json`),
  the last one written in JavaScript. The app is built with 7, a native program. Both install a `tsc`
  command and either may win, so the npm scripts call 7 by its path. Do that instead of `npx tsc`.
- **Its own worker**, about 1.1 MB compressed with the language's type definitions (`libs.ts`), so
  JavaScript doesn't download it. Loading does a first check, since that one takes far longer than the rest.
- **Checking types** (`harness.ts`): the setup, the answer and a template's `accepts` and `rejects`
  are compiled as one program in strict mode, each check in a function of its own. Everything in
  `accepts` must compile and everything in `rejects` must not. This passes any type that behaves right, such as an `interface` for a `type`.
- **Running**: the types are removed, and JavaScript's `compareRuns` does the rest. A source map gives
  the line of an error.
- **Not caught**: a type that is wrong in a way no check tries. The validator replaces every type in the
  solution with `any`, and fails if that still passes.
- **Overview cards**: each ` ```ts ` block must compile. `// → text` works as in JavaScript, and a line
  ending in `// error` must have a type error.

### Node.js

7 skills. What could come next is in [ideas.md](ideas.md#more-nodejs).

- **Only what Node adds** to JavaScript, which is a language of its own here.
- **Stand-ins** (`system.ts`), since a browser has none of Node's modules:
  [memfs](https://github.com/streamich/memfs) for `node:fs/promises` and the `Sync` functions of `node:fs`,
  path-browserify for `node:path`, and the `events` package for `node:events`. `URL` is the browser's own. `readline.ts` has its own
  `createReadStream` and `node:readline`, only for reading a file line by line. memfs's version is pinned,
  since an update could change grades. `vite.config.ts` replaces the Node modules memfs itself imports.
- **Imports** (`imports.ts`): code runs with `eval`, which can't have `import`, so each one becomes a
  `const` before it runs. A module or name that isn't there is explained before running anything.
- **Running** is JavaScript's `runJs`. Every run gets new files, in `/work`. Like Node, it waits for
  reads and writes that nothing awaited.
- **Grading** (`harness.ts`) uses JavaScript's `compareRuns`, once with the data shown and once with each
  hidden case, as in Bash. It can also compare the files and folders left behind, and the exit code.
- **Arguments and environment** come from the exercise's data. A comment above the given code shows how the
  program was started. `process.exit` stops the program by throwing.
- **Real Node**: `npm run validate-content` also runs every solution and overview example as a real
  program (`scripts/validation/realNode.ts`), in the Node that runs the script. Values, output, files,
  folders and the exit code must be the same. `node.test.ts` compares more of what a learner might use.
- **Left out**: functions that take a callback (a note in the files overview shows one), other uses of streams, other modules, `require`, `import()` and
  `import.meta`. Most give a message that says so.
- **Not caught**: a valid answer that uses something a stand-in does differently and no test covers.

## How a session works

1. On start, the app loads every attempt from the store and replays them through the
   engine (`engine.replay`) to rebuild learner state. Attempts are the only stored facts;
   skill state, schedules, mastery and summaries are all derived from them.
2. The engine picks the next exercise (`selection.ts`): warm-ups (two, or one in a 5-minute
   session), then retries, then the rest of the session's new skill, then due reviews, then
   a new skill (at most one a session, two a day, and not with under 2 minutes left), then
   practice ahead of schedule. A session can have a focus (`focus.ts`), one skill or one area,
   and everything but the warm-ups then sticks to it.
3. The language runtime turns the template into a concrete exercise with a random seed
   (`instantiate`), and grades submissions (`grade`) by running the learner's code and the
   reference solution side by side and comparing results.
4. Each finished exercise becomes an `Attempt`, appended to the store and folded into state
   (`engine.apply`), which emits domain events.
5. The Progress screen replays the log once more (`buildProgress` in `progress.ts`),
   recording state at the end of each day, so history needs no storage of its own.
   The home page's Recent practice counts the same log by day (`activityByDay` in `activity.ts`).

### When the app fails

- **During a session**, a failed check, save or load shows a message with a Try again button
  (`SessionProblem.tsx`). It doesn't use up a try, and the time until the next key or try isn't
  counted.
- **A language worker that fails** to load or stops working is thrown away, so the next call starts
  a new one (`HarnessWorker.ts`).
- **After an update**, files of the build before it are gone, so a page that was already open can fail. The
  page compares its entry script with the live one (`version.ts`) when something fails to load, when
  the learner comes back to it, and every 30 minutes. If they differ it asks for a reload. In a session it
  only asks if something fails, because reloading ends the session.

## Routes

Every screen has a URL (`src/app/router.tsx`, TanStack Router, code-based routes). Everything
in a language is under `/lang/<language>`, so each language gets its own subtree and the top level
is for pages about the whole app:

| URL                                                  | Screen                                                                    |
| ---------------------------------------------------- | ------------------------------------------------------------------------- |
| `/`                                                  | the home page: what the app is for, and every language with your progress |
| `/how-it-works`                                      | `docs/how-it-works.md`, up to its "repo only" marker                      |
| `/privacy`                                           | `docs/privacy.md`, the same way                                           |
| `/sync`                                              | share one history between browsers                                        |
| `/feedback`                                          | write to the people who make the app                                      |
| `/lang`                                              | redirects to the languages on the home page                               |
| `/lang/python`                                       | Practice: start a session, see what's in it, and a map of every skill     |
| `/lang/python/skills?filter=new`                     | skills; `filter` is `learning`, `mastered` or `new` (none = all)          |
| `/lang/python/progress`                              | progress                                                                  |
| `/lang/python/reference/<skill>`                     | one overview; `/lang/python/reference` opens the first                    |
| `/lang/python/practice`, `/lang/python/placement`    | a session                                                                 |
| `/lang/python/practice?focus=zip`                    | practice sticking to one skill, or an area with `focus=area-loops`        |
| `/lang/python/summary`                               | the session just finished                                                 |
| `/lang/python/exercise?template=…&seed=5&level=fill` | one exact exercise, to look into a report; nothing is recorded            |

A skill appears in a URL by its id without the language prefix (`python/zip` → `zip`;
see `skillRoutes.ts`). Sessions live only in memory, so the summary travels in history
state and a cold `/lang/python/summary` goes to `/lang/python`. Stepping between overviews replaces the
history entry, so Back and <kbd>Esc</kbd> return to wherever the reference was opened
from. Routes are history-mode, so a host must serve `index.html` for unknown paths.

Languages used to be at the top level. `oldUrls.ts` redirects `/python` and everything below it.

The header has the same two levels (`src/app/header/`). Its first row is on every page and only has
what belongs to the whole app: How it works, the History menu and the theme. A language's screens add
a second row with the language picker and its sections; switching language stays in the same section.
`Page` and `LanguagePage` (`src/app/page/`) put the header and footer around a screen. A session and
its summary have neither.

## The adaptive model

A map from each piece to its code. [how-it-works.md](how-it-works.md) explains them in plain
language, with the reasoning.

| Piece            | Where                       | What it does                                                                                                                                              |
| ---------------- | --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Scaffold level   | `learnerState.ts`           | copy → fill → compose per skill; a fail drops one level, two first-try passes raise one; a combined miss changes nothing, and one harder miss is forgiven |
| Review schedule  | `reviewScheduler.ts`        | one FSRS card per skill (ts-fsrs); fail → Again, slow → Hard, pass → Good, fluent → Easy; below compose, success is at most Hard                          |
| Difficulty match | `rating.ts`, `selection.ts` | Elo ratings for skills and templates; compose aims for 85% predicted success, with a harder template after every 2 passes in a row                        |
| Fluency          | `fluency.ts`                | target time = thinking allowance + characters ÷ typing speed + 25% slack, timed to submit; typing speed is learned from copy exercises                    |
| Mastery          | `learnerState.ts`           | 3 fluent compose attempts, 2+ templates, 3+ days, last compose not failed                                                                                 |
| Placement        | `placement.ts`              | tests the deepest untested skill; a pass marks all prerequisites known; a miss leaves the skill new                                                       |
| Parking          | `selection.ts`              | a started skill is only reviewed (or warmed up on) once its prerequisites reach compose                                                                   |

v0 simplifications worth knowing:

- A failed multi-skill exercise counts as a fail for every skill in it.
- Mastery days are UTC dates; the daily new-skill cap uses local dates.
- A missed idiom makes its skill due now (or, if new, introduced next).
- Warm-ups prefer skills that are not due, so they don't give away a review's answer.

## Content

Templates are YAML (`content/python/core/templates/`). Each has a seeded `generate` block,
read-only `setup`, an idiomatic `solution` with `<<blanks>>` for the fill level, and
`check`s compared against the solution. A
template can name a shared TypeScript generator with `data` instead of writing a `generate`
block; see [exercise-format.md](exercise-format.md). `npm run validate-content` runs every template
over 20 seeds in Node's Pyodide and fails on anything that would mislead a learner. The
checks every language goes through are in `scripts/validation/sharedChecks.ts`; each language
supplies its grader, template markup and overview checks (`scripts/validation/<language>.ts`).
Java's needs JDK 25, and its header says how ` ```java ` examples are checked.

Each skill also has an overview card (`content/python/core/overviews/<skill-id>.md`): a
short Markdown cheat sheet with the forms, a few examples and the common slips, shown on
the Reference screen. Cards use a small Markdown subset (headings, paragraphs, lists,
`inline code`, **bold**, fenced code). A ` ```python ` block is an example: the validator
runs it, and a top-level line ending in `# → value` must evaluate to that repr (or print
exactly that). A ` ```python form ` block shows the syntax with placeholder names, so it is
only compiled. The validator fails if a skill has no card.

Two longer kinds of page are optional, and their code blocks go through the same checks:

- `deep-dives/<skill-id>.md` explains one skill further. It opens from "Go deeper" under the card.
- `guide.md`, next to `skills.yaml`, is about the whole language. It starts with a `# Title` line and
  comes first on the Reference screen. So far only Bash has one.

## Where the future ideas plug in

| Idea             | Seam that already exists                                                                                                                                                       | What's left                                                                               |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| More languages   | `LanguageRuntime`, `createLanguages`, a shareable `PyodideWorker`, per-language content folders and validators, `app/editor/languageModes.ts`, `app/landing/languageIntros.ts` | a runtime, a content pack, a validator, an editor mode and a home page intro per language |
| Cloud deployment | static build (`npm run build`), code runs client-side                                                                                                                          | a host; a sync API for the attempt log once there are accounts                            |
| Login            | `IdentityProvider`, `learnerId` on every attempt                                                                                                                               | an OAuth provider; claim `'local'` attempts on first sign-in                              |
| Gamification     | `EventBus` with session, attempt and skill events; full history replayable                                                                                                     | listeners and UI; XP/streaks can be computed from existing history                        |
