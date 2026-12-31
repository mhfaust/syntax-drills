# How Syntax Drills works

## Overview

The goal is to recall syntax quickly, without looking it up. Every exercise goes around the
same loop:

1. **Pick** a skill that needs work, and an exercise at the right level for it.
2. **Check** the answer by running it.
3. **Judge** how well it went, allowing for your own typing speed.
4. **Update** what the app believes about you: your level, your rating, the next review date
   and whether the skill is mastered.

The app asks four separate questions about each skill, and keeps a separate answer to each:

| Question                             | Answered by         |
| ------------------------------------ | ------------------- |
| How much help do you need?           | Level               |
| How hard an exercise can you handle? | Rating              |
| When are you likely to forget it?    | Review schedule     |
| Do you really know it?               | Fluency and mastery |

## Skills and exercises

Each language has its own skills, and your progress in one doesn't affect another. Some skills
depend on others: in Python, `range()` needs `for … in`, which needs lists. A new skill unlocks once you can
practice everything it depends on at the Write level.

Exercises are written as templates that fill in fresh names and numbers each time, so you
practice the syntax instead of memorizing one answer. Some combine several skills. Those
only appear at the Write level, once you've started every skill involved.

## Levels: how much help you get

| Level       | What you do              |
| ----------- | ------------------------ |
| **Copy**    | Type the code shown      |
| **Fill in** | Complete the blanks      |
| **Write**   | Write it all from memory |

- Two first-try passes in a row move a skill up a level. Speed doesn't matter here.
- Passing on a second or third try keeps you at the same level but restarts the count.
- A miss moves the skill down to one level below the exercise you missed (Copy is the
  lowest).
- Missing an exercise that combines skills never moves them down, because it doesn't show which one
  tripped you up. It may only be combining them.
- One miss on a harder Write exercise is forgiven: you stay at Write. A second miss moves you down,
  unless you passed a Write exercise for that skill in between. Moving down clears the count, so you
  get the same allowance when you're back at Write. "Harder" means harder than the skill's easiest
  exercise.

A miss means using up all three tries or choosing **Show answer**. Either way, you then type
the correct answer before moving on, so the last thing your fingers did was right. (The placement
test skips that step.)

## Checking an answer

The app runs your code and the reference solution, then compares what they produce: the
variables, function results or printed output the exercise asks for. Your code doesn't have
to match the reference, but if the exercise asks for a particular construct, such as a list
comprehension, you do have to use it. Code that runs for more than 2 seconds is stopped.

In SQL, your query's rows are compared with the reference query's. The order of the rows only
matters if the exercise asks for one, and so do the column names. Your query then runs again with a
few extra rows you weren't shown, such as one with a missing value, because a wrong query can
happen to be right for a small table. If it fails only then, you're shown the rows that were added.
A query that takes more than a second is stopped. Any query with the right rows passes, unless the
exercise asks for something in particular, such as `WITH` or a window function.

An `INSERT`, `UPDATE` or `DELETE` is checked the same way, by comparing the tables it leaves behind.

In Bash, your code is compared by what it prints, the variables it sets, the files it leaves behind or
what your function does, depending on the exercise. It then runs again with other data, such as a file
name with a space or an empty value, because a missing quote often goes unnoticed. If it fails only
then, you're shown that data. Bash runs in an imitation called just-bash, so a rarely used feature
may be missing.

JavaScript runs in your browser's own engine. Tiny differences between decimals, such as
`0.1 + 0.2` and `0.3`, don't count.

In TypeScript, the real compiler checks your types first. It tries code that your types should allow,
and code they should turn down, so `any` rarely passes. Then your code runs as JavaScript does. The
exercises only cover what TypeScript adds, so learn JavaScript first.

Node.js programs also run in your browser, with files in memory and stand-ins for a few of Node's
modules. They are compared by their values, what your functions do or the files left behind. As in
Bash, many run again with other data. Other modules, and functions that take a callback, aren't there.
Learn JavaScript first here too.

Java runs in CheerpJ, which downloads the first time you open Java. The first check can
take about 10 seconds.

**Working but clunky code still passes.** In Python, if you write `for i in range(len(xs))`, you get
credit plus a note about `enumerate()`. The app also acts on it: the skill that teaches the
better form becomes due now, or goes to the front of the new skills if you haven't started
it. The app can spot nine clunky patterns like this in Python, three in JavaScript and
two in TypeScript. It doesn't check for them in Java, SQL, Bash or Node.js.

## Scoring: fluent, correct or slow

Each exercise has a target time:

> **target = typing time at your speed + 25% slack + thinking time**

| Result                | What it takes                                  |
| --------------------- | ---------------------------------------------- |
| **Fluent**            | Right first time, within the target            |
| **Correct**           | Right first time, within twice the target      |
| **Correct, but slow** | Right, but slower than that or after a retry   |
| **Not yet**           | Three wrong tries, or you asked for the answer |

Thinking time is 4 seconds for Copy and 8 seconds for Fill in and Write. It covers reading
the exercise too. The clock runs from when the exercise appears to when you submit.

**Your typing speed is learned, not assumed.** It starts at 3.5 characters a second (about
42 words a minute). Each Copy exercise you get right first time moves it a quarter of the way
toward the speed you just showed, so it follows you without lurching after one odd result.
Automatic indentation isn't counted as typing.

**The slack keeps it fair.** Everyone's speed varies from one exercise to the next. Without
slack, a fumbled bracket would eat into thinking time, and slower typists would lose the most.

Here is the same 35-character Write exercise for two people:

| Typing speed | Typing | Slack | Thinking | Target |
| ------------ | -----: | ----: | -------: | -----: |
| 42 wpm       |    10s |  2.5s |       8s |  20.5s |
| 20 wpm       |    21s |  5.3s |       8s |  34.3s |

Both have the same time to think, and that's the part that shows whether you know the syntax.

## Mastery

A skill is mastered when you have **three fluent Write attempts**, on **at least two different
exercises**, over **at least three different days**. The variety shows you know the syntax and
not just one exercise. The days show that it lasted overnight.

- Fluent attempts add up. A slow or missed one in between doesn't erase them.
- Missing your latest Write attempt suspends mastery until you next get one right.
- Mastered skills still come up for review.

## Reviews: when a skill comes back

Reviewing just before you'd forget something is the most efficient way to keep it. Each skill
has a memory model, from a published algorithm called FSRS, that estimates how quickly you'll
forget it. Better results push the next review further away:

| Your result       | What the scheduler hears |
| ----------------- | ------------------------ |
| Fluent            | Easy                     |
| Correct           | Good                     |
| Correct, but slow | Hard                     |
| Not yet           | Again                    |

Passing at Copy or Fill in never counts for more than Hard, however quick it was, because
recognizing syntax is easier than recalling it.

These are the approximate waits after each Write review, for someone who went through Copy and
Fill in on the first day, then did each review as soon as it was due:

| Every result is… | 1st      | 2nd      | 3rd    | 4th     | 5th      |
| ---------------- | -------- | -------- | ------ | ------- | -------- |
| Fluent           | 10 hours | 3 days   | 9 days | 38 days | 6 months |
| Correct          | 7 hours  | 1 day    | 3 days | 7 days  | 13 days  |
| Slow             | 5 hours  | 12 hours | 1 day  | 1 day   | 2 days   |

## Difficulty: finding the right challenge

At the Write level, the app aims for exercises you'd get right about **85% of the time**: hard
enough to stretch you, easy enough to keep you moving.

It predicts that with Elo ratings, the system used to rank chess players. Think of each
exercise as a match between you and the template. Each skill has a rating (starting at 1000),
and each template has a difficulty on the same scale (starting at 850 for the easiest). After
each Write attempt, both move:

- A surprising result moves them a lot, and an expected one barely moves them.
- Do better than predicted and your rating rises while the template's difficulty falls. Do
  worse and the reverse happens.

So difficulty is personal: a template that keeps tripping you up becomes "harder" for you. The
app also avoids templates you've seen recently when it has others to offer, and leans toward ones
you've seen less.

**Every so often it stretches you.** After every second Write exercise in a row you get right for a
skill, the next one is harder than usual, if there is one within reach. It may combine skills. It
picks the harder exercise you've seen least. A miss restarts the count.

## What a session is made of

After each exercise, the app takes the first of these that applies:

1. **Warm-up:** easy Copy exercises to start, two of them, or one in a session of 5 minutes or less. They
   update your typing speed but aren't scored.
2. **Try again:** a skill you missed, after at least two other exercises and at most twice a
   session.
3. **New skill, continued:** this session's new skill, until you get it right at the Write level, for
   up to six exercises.
4. **Review:** whatever is due, most overdue first, without the same skill twice in a row.
5. **New skill:** one a session and two a day at most, and never with under 2 minutes left.
6. **Practice:** when nothing is due, the skills that will be due soonest.

You can also give a session a **focus**, either one skill or a whole area such as Loops. Then only
the warm-ups come from elsewhere, where possible, and the rest follows the order above within the
focus. It counts like any other practice. If you haven't started anything in the focus, one new skill
starts even if you've had your two for the day. A new skill still has to be unlocked first.

Sessions are 5, 10 or 20 minutes. One skill has only a few exercises, so a session on a single skill
is 2, 5 or 10 minutes instead. A skill you haven't started needs at least 5, so its introduction
isn't cut short.

If a miss drops a skill below the Write level, the skills that depend on it wait until it
recovers, because there's little point drilling something whose foundation is shaky.

The session ends after the exercise you're on when time runs out. You can pause between
exercises, but not during one.

The summary at the end has a line for each skill you practiced, warm-ups aside: how each exercise
went, the stage it started and ended the session at, when it's next due, and what it still needs to
reach the next stage. Mastered skills come first, then the ones that moved up, stayed put and
dropped.

Once an exercise is scored, its skill names become links, including while you retype an answer you
missed. Opening one shows that skill's cheat sheet and pauses the session until you close it.
Before that they're plain text, because reading the syntax first would turn recall into copying.

## The placement test

Up to 15 Write exercises, starting with the skills that depend on the most others. Pass one,
and everything it builds on is marked as known. Miss one, and the test skips everything that
builds on it. That covers a lot of ground without testing every skill.

A miss costs nothing: the skill simply stays new. Skills marked as known still get reviewed,
so a wrong assumption gets caught.

While there are skills you haven't started, you can take the test again from the Practice screen. It
only asks about those, and it keeps your history.

## Your history is the only thing saved

The app stores a record of each exercise: what you wrote, how long it took, the errors you
hit. It doesn't store your levels, ratings, review dates or mastery. It works them out by
replaying your whole history each time it loads.

That means improvements to the scoring apply to everything you've already done, as if they had
always been there. It also means a change can shift your past results and review dates.

Everything stays in your browser, so use **Export history** to back it up.

## Known rough edges

- Missing an exercise that combines skills counts as a miss for all of them, even if only one
  tripped you up. Their levels don't change, but all of them come up for review sooner.
- The three days for mastery are counted in UTC, so an evening session may count as the next
  day. The limit on new skills uses your local day.
- Thinking time is the same for every Write exercise, however long its instructions are.
- The app records your longest pause and how often you backspace, but doesn't use them yet.

## Credits

**Built with CheerpJ**, from Leaning Technologies (cheerpj.com), which runs Java in the browser.

<!-- repo only: the app's How it works page stops here -->

## Where the numbers live

All of these are judgment calls that can be tuned. When you change one, update this page too;
the app shows it as its How it works page. For how the code is organized, see
[architecture.md](architecture.md).

| Setting                                  | File in `src/core/engine/` |
| ---------------------------------------- | -------------------------- |
| Thinking time, slack, typing speed       | `fluency.ts`               |
| Moving between levels, mastery           | `learnerState.ts`          |
| Session order, new-skill limits, retries | `selection.ts`             |
| Session lengths, warm-ups                | `sessionLength.ts`         |
| 85% target, ratings                      | `rating.ts`                |
| Review schedule                          | `reviewScheduler.ts`       |
| Placement length                         | `placement.ts`             |

Outside the engine: the three tries are in `src/app/session/useDrillSession.ts`, starting
difficulties in `src/languages/shared/contentPack.ts`, and the clunky-code patterns in
`src/languages/python/harness/drill_idioms.py`.
