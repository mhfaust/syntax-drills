# Privacy and security

## The short version

- **There's no account.** You can practice without telling us anything about yourself.
- **Your practice history stays in your browser.** It isn't sent to us, so we can't see it. The one
  exception is an answer you choose to report.
- **Feedback is sent only when you press Send.** We can read it, and adding contact details is up to you.
- **There are no ads, cookies or analytics.**
- **The code you write runs on your own computer**, and is kept from sending your history to other
  websites.

Since we don't have a copy of your history, we can't restore it either. Use **Export history** to back
it up.

## What the app saves

The app saves a record of each exercise in your browser's storage: the code you wrote, how long it took
and the mistakes you made. It also saves your theme and session length.

All of it belongs to one browser on one device. A different browser starts with an empty history, and
so does a private window, which forgets everything when you close it.

## What other companies can see

Like any website, the app has to be downloaded from somewhere. That shows a company your IP address,
your browser's type and which files you asked for, which can reveal the language you opened.

| Company                 | When                         | Why                                       |
| ----------------------- | ---------------------------- | ----------------------------------------- |
| Vercel                  | When you open or use the app | It hosts the app                          |
| Leaning Technologies    | Only when you open Java      | It makes CheerpJ, which runs Java for you |
| Turso, part of Supabase | Only when you send feedback  | It stores the messages                    |

None of them is sent your practice history, except an answer you choose to report. Feedback goes through Vercel to Turso, so both handle what you
send. Turso gets it from Vercel and not from your browser, so it doesn't see your IP address.

## If you send feedback

You can send us a message, or report an answer that you think should have passed. Open **What will be
sent** to see all of it before you press Send:

- **Your message**, and contact details if you add them.
- **Your browser's name and version**, and the version of the app.
- **For a report,** which exercise it was, how your answer was marked, and your code with what the check
  said about it. You can leave out the code, and then what the check said is left out too.

We can read all of this, so leave out anything private. It isn't linked to your practice history. We don't
save your IP address with it, only the day it arrived.

- **How long we keep it:** about a year. We erase your contact details sooner, once we've dealt with the
  message.
- **To have it deleted sooner,** send another message that quotes the reference you were given. A deleted
  message can stay in Turso's backups for about a day.

## How your code is kept in check

Your answers run in your browser, in a separate worker for each kind of code. Your browser enforces
strict limits on what each worker can contact:

| Language                                           | What its code can contact             |
| -------------------------------------------------- | ------------------------------------- |
| Python, SQL, JavaScript, TypeScript, Node.js, Bash | Nothing                               |
| Java                                               | Its own address and CheerpJ's servers |

This matters most if you paste in code that someone else wrote. It can't send your history to them.

It could still damage the history saved in this browser, though. Read code before you run it, here as
anywhere, and export your history now and then.

## Why Java is separate

Java needs CheerpJ, a program that comes from another company's servers. So the app runs it at a web
address of its own. Browsers keep each address's storage apart, so CheerpJ can't read your history.

It does handle the Java code you write, because running that code is its job. CheerpJ runs in your
browser, but it can also contact its own servers, so we can't promise that your Java code never leaves
your computer. Don't put anything private in it.

## What this doesn't protect against

- **People who use your browser.** Your history isn't locked or encrypted there.
- **Browser extensions and harmful software** on your computer. They may be able to read what any website
  shows or saves.
- **Changes to the app itself.** You get the latest version each time you open it, so you're trusting
  whoever publishes it, as with any website.

We've tested these protections ourselves in Chrome, Firefox and Safari. No outside security expert has
reviewed them.

## Keeping or deleting your history

- **To back it up or move it**, open the **History** menu at the top of the page (**Menu** on
  a phone). Export history saves a file, and Import history adds one to the browser you're using. The
  file isn't encrypted, and it includes the code you wrote.
- **To delete it**, clear this site's data in your browser's settings. We have no copy to delete.
- **It can also disappear by itself.** Clearing your browsing data removes it, and some browsers, such as
  Safari, may delete a site's data if you don't visit for a while.

This doesn't delete feedback you've sent. For that, see "If you send feedback" above.

## The technical details

- History is in IndexedDB. The theme and session length are in localStorage.
- Each worker is served with its own Content Security Policy, which blocks every connection that isn't
  listed. The app's pages have one too, and only run the app's own scripts.
- Java runs in a hidden frame on a different origin. It exchanges messages with the app, and each side
  checks where messages come from.
- Other websites can't show the app inside their own pages.
- Everything is sent over HTTPS.
- Feedback is sent to the app's own address. The server refuses a message with any field it doesn't expect.

## Questions and problems

Use **Send feedback** at the bottom of most pages. Only we can read it, apart from the companies that handle
it for us. Add contact details if you'd like a reply.

The code is public, so you can check any of this: github.com/mhfaust/syntax-drills. You can also open an
issue there, but issues are public, so leave out anything private.

<!-- repo only: the app's Privacy page stops here -->

## Keeping this page true

The app shows this file as its Privacy and security page. Claim only what is built and tested, and change
the page together with anything it describes:

| Claim                                 | Where it comes from                                                                  |
| ------------------------------------- | ------------------------------------------------------------------------------------ |
| What each language's code can contact | `src/securityPolicies.ts`; a test compares it with the table above                   |
| Java's separate address               | `src/languages/java/runner`                                                          |
| What is saved                         | `src/core/model/attempt.ts`, `src/app/theme.ts`, `sessionLengthChoice.ts`            |
| What feedback contains                | `server/feedbackApi.ts`, which refuses anything else                                 |
| How long feedback is kept             | `server/feedbackStore.ts`; old messages go when a new one arrives or the script runs |
| No cookies or analytics               | nothing adds them, including Vercel's own analytics, which is optional               |

If sync is built, most of this page changes. See the [privacy notice](sync-design.md#privacy-notice) in
its design.
