# Syntax Drills

Adaptive, keyboard-first drills for getting a language's syntax into your fingers.
Short, literal exercises ("map these months to their totals"), timed, with no autocomplete.
Python, Java, SQL, Bash, JavaScript, TypeScript and Node.js.

<table>
  <tr>
    <td colspan="2">
      <img src="docs/screenshot-session-dark.png" alt="A practice session in dark mode, on its third exercise with 9:33 left: the prompt asks for a list of the names in prices whose price is over 11, the given dictionary is shown, and the answer is half typed in the editor, with Check and Show answer buttons below">
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center"><sub>A session: write the code from memory, against the clock</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshot-home-dark-2.png" alt="Syntax Drills Practice screen for Python in dark mode: counts of skills due, learning, mastered and not started, a 'Due today' list of skills with their level, the next new skill with a code sample, a 'Start a session' button, and a map of skills by area">
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshot-session-done-dark.png" alt="Session summary in dark mode: 25 exercises in 9:57, 22 of 23 correct and 16 of 23 fluent, with the slowest skill, the most common error, the skill started and the skill mastered this session">
    </td>
  </tr>
  <tr>
    <td align="center"><sub>Practice: what's due for review, and where every skill stands</sub></td>
    <td align="center"><sub>After a session: accuracy, fluency and what to work on</sub></td>
  </tr>
</table>

## Run it

```bash
npm install
npm run dev        # http://localhost:5199
```

Use `localhost`, not `127.0.0.1`: Java runs separately at that address, so it can't read your history.

Everything runs in the browser: Python via Pyodide, SQL via the SQLite inside Pyodide, Java via
CheerpJ (loaded from its own servers), Bash via just-bash, JavaScript in the browser's own engine, TypeScript via its own compiler, Node.js with stand-ins for its modules, history in IndexedDB. Use
**Export history** in the History menu to back up your progress.

## Checks

```bash
npm run check      # typecheck + tests + module boundaries + content validation
```

Checking Java content needs JDK 25. Bash solutions are also run in the bash on your computer, if
there is one, and Node.js solutions in the Node that runs the checks.

## Using it

- **Home page:** every language, with what's due and your progress in each, and which ones
  you practiced on each day of the last 12 weeks. The logo brings you back to it.
- **First time:** pick a language, then take the placement test (up to 15 exercises) or start
  from the beginning. You can retake it from the Practice screen while there are skills you
  haven't started.
- **Sessions:** 5, 10 or 20 minutes, chosen when you start one. Two warm-ups (one in a
  session of 5 minutes or less), then reviews and at most one new skill: two a day at most, and none
  started in a session's last 2 minutes.
- **Focus:** a session can stick to one skill or a whole area. Choose it when you start, or use
  the Practice buttons on the Skills and Reference screens. A session on one skill is 2, 5 or 10
  minutes, or 5 or 10 if you haven't started the skill.
- **Levels:** each skill moves through _Copy_ (type shown code), _Fill in_ (complete the
  blanks) and _Write_ (from scratch). Misses move it down; two clean passes move it up.
- **Keys:** <kbd>⌘</kbd><kbd>↵</kbd> checks your code, <kbd>↵</kbd> moves on after a pass.
- **Show answer** counts as a miss, then you retype the answer to continue.
- **Skill names** become links once you've finished an exercise, or missed it and are retyping
  the answer. Clicking one pauses the session and opens that skill's cheat sheet beside it.
  Closing it resumes.
- **Reference:** a short cheat sheet for every skill, from the header or by clicking a
  skill on the Skills screen. <kbd>←</kbd> <kbd>→</kbd> step through them.
  Some skills have a longer page under _Go deeper_, and Bash has a guide to how the language works.
- **How it works:** what's behind the scoring, reviews and mastery.
- **Progress:** skills by stage over time, exercises per session, and how your speed on
  each skill compares to its target time.

## Adding exercises

Add a template to a file in `content/<language>/core/templates/`
([exercise-format.md](docs/exercise-format.md) explains the format), then run `npm run validate-content`. A new skill
also needs an overview card in `content/<language>/core/overviews/<skill-id>.md`.

## Learn more

- [How it works](docs/how-it-works.md): how the app scores answers, picks exercises, schedules
  reviews and decides you've mastered a skill, in plain language.
- [Privacy and security](docs/privacy.md): what the app stores, who can see it, and how it's protected.
- [Architecture](docs/architecture.md): how the code is put together.
