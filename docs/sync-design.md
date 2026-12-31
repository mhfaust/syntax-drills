# Sync design

**Status: sync is built and works locally** (step 4 of the [build order](#build-order)). It isn't deployed
yet. This replaces the
[local server design](sync-design-local.md), which is kept for reference.

Optional sync, so a learner can practice in several browsers and on several devices with one history.
The app is hosted on Vercel, and the shared copy is stored in Turso, a hosted SQLite database.

**In scope:** opt-in sync for anyone using the public app, with no accounts.
**Not in scope:** sign-in, running your own server, sharing history between people. See [Later](#later).

## Principles

1. **The app works fully without sync.** Sync is off until the learner turns it on. Until then no history
   leaves the browser, and Export and Import are how they back it up and move it.
2. **The server can't read history.** It is encrypted in the browser with a key the server never receives.
3. **We collect as little as possible.** No name, email or account, and no analytics on sync.
4. **Leaving is easy.** Learners can stop syncing or delete the synced copy at any time.

## Overview

```text
browser A: IndexedDB ──encrypt──▶ ┌──────────────────┐      ┌──────────────────┐
                     ◀─decrypt─── │ Vercel           │      │ Turso            │
                                  │  the app's files │ ───▶ │  encrypted items │
browser B: IndexedDB ──encrypt──▶ │  /api/v1         │ ◀─── │                  │
                     ◀─decrypt─── └──────────────────┘      └──────────────────┘
```

- **Each browser keeps a full copy.** Practice reads and writes IndexedDB, as it does today, and never
  waits for the network to save an attempt.
- **Attempts never change.** They are only added, each with a unique id, so merging two histories is
  a union and there are no conflicts to resolve.
- **Skill state is worked out in the browser** by replaying the log, as it is today.
- **A vault** is one learner's encrypted history on the server. One sync code opens one vault.

## What the learner sees

Everything is on the Sync page, `/sync` (`src/app/sync/`). The History menu links to it and shows the
current state in one line. A dot on the menu's button says that syncing can't go on without the learner.
For now the hosted app's menu has the link only in browsers that already sync, so elsewhere it starts by
opening `/sync`.

**Off, the default.** The menu says _"Saved in this browser only"_ and offers _"Sync with other
browsers"_.

**Turning it on** takes one step:

> **Sync your history**
>
> Your history is encrypted in this browser before it's sent, so our server can't read it. If you lose
> this code, we can't recover it.
>
> `K7QF-9M2X-TR4H-W8PD-3VNC-6JYA`
>
> [Copy] [Download]
>
> ☐ I've saved my code
>
> [Turn on sync]

Nothing is sent before the last button. The code is also in a hidden password field, so password managers
can offer to save it.

**Adding a browser.** The learner opens a link copied from a browser that syncs, or chooses _"I have a sync
code"_ and enters it. The app always says how many
exercises each side has and asks before combining: _"Only continue if this is your own code."_ See
[Joining by link](#joining-by-link) for why.

**Day to day** the menu shows _"Synced 2 minutes ago"_, _"3 exercises waiting to send"_ or _"Can't reach
the sync server"_.

| Situation                               | What happens                                                                     |
| --------------------------------------- | -------------------------------------------------------------------------------- |
| The code has a typo                     | The app says so before contacting the server                                     |
| The code is lost, a browser still syncs | _"Show my sync code"_ in that browser                                            |
| The code and every browser are lost     | The history is gone, unless there is an export                                   |
| Someone else has the code               | Later, _"Change my code"_ makes a new one. It can't undo what was already copied |

**Leaving** has two separate choices, and neither removes history from any browser:

- **Stop syncing this browser** forgets the code here. Other browsers carry on. If attempts are still
  waiting, the app offers to send them first.
- **Delete synced history** erases the server's copy and stops sync in every browser.

## Sync code and encryption

The code is 24 characters: 22 random ones (110 bits) and 2 that catch typos. It uses the Crockford
base32 alphabet, which leaves out letters that look like digits. Case and dashes don't matter.

The check characters catch any two wrong characters and any two that were swapped.

The browser derives three values from the 24 characters, without dashes, with HKDF-SHA-256, no salt and a
different label for each (`syntax-drills/v1/access-token`, `…/encryption-key` and `…/id-key`). A slow
password hash isn't needed, because the code is random and too long to guess.

| Value           | Used for                              | Sent to the server |
| --------------- | ------------------------------------- | ------------------ |
| `accessToken`   | proving the browser may use the vault | yes                |
| `encryptionKey` | encrypting attempts                   | never              |
| `idKey`         | hiding attempt ids                    | never              |

- **The server stores only a SHA-256 hash of `accessToken`**, so a leaked database can't be used to open
  vaults.
- **Each attempt is encrypted separately** with AES-256-GCM and a new random 96-bit nonce. The envelope
  version and item id are authenticated too, so the server can't swap one item for another unnoticed.
- **Attempt ids are hidden.** They are ULIDs, which contain the time they were made. The server gets
  `HMAC-SHA-256(idKey, attempt.id)` instead. Every browser computes the same value, so duplicates are
  still recognized.
- **Attempts are padded** with spaces to the next full KB before encryption, so their size says little about the code
  that was typed.

All of this is in the browser's built-in Web Crypto, so it needs no library. It works only over HTTPS or
on `localhost`.

### What this protects, and what it doesn't

| Someone who has                    | Can they read history?                                                                |
| ---------------------------------- | ------------------------------------------------------------------------------------- |
| The database, or a backup of it    | No                                                                                    |
| Access to our Vercel or Turso logs | No                                                                                    |
| The sync code                      | Yes, all of it. They can also delete the synced copy                                  |
| The learner's unlocked browser     | Yes. History and the code are stored there unencrypted                                |
| Control of the app's own code      | Yes. A changed app could send the code elsewhere. This includes whoever can deploy it |

The last row is a limit of every web app that encrypts in the browser, so we should never claim more
than _"our server can't read it"_.

**The server still sees** the learner's IP address with each request, when browsers sync (which is
roughly when someone practices), and how many items a vault has. We don't store IP addresses, but Vercel
handles them, and keeps request logs for an hour on the Hobby plan.

### Joining by link

**Built.** A link saves typing the code. _"Copy link"_ is under _"Add another browser"_ on the Sync page, next to
_"Show my sync code"_. Typing the code still works.

The link is `https://<app>/sync#code=…`, at the address the app is open at. Browsers don't send the part
after `#` to the server, so the code stays out of our request logs.

**A link never joins by itself.** Otherwise anyone could send a learner a link with the sender's own
code, and the learner's history would be uploaded to a vault the sender can read. It only fills in the code
and goes to the same question as typing it, which says that the history will be added to _this browser_,
since a link can open in a different one than expected.

| The link is opened in a browser that | What happens                                                              |
| ------------------------------------ | ------------------------------------------------------------------------- |
| doesn't sync                         | It looks up the code, then asks before combining                          |
| already syncs with this code         | It says so, and changes nothing                                           |
| syncs with another code              | It says to stop syncing here first, and changes nothing                   |
| can't read the code, or finds a typo | It shows the usual form for entering a code, and says the link is damaged |

**The link is as secret as the code**, so _"Copy link"_ comes with the same warning. Whatever app the learner
sends it with can see it.

**The app removes the code from the address bar** before the router starts (`openedLink.ts`), and keeps it only in
memory until the learner answers. The full link still ends up in the browser's history: Chrome and Firefox
both kept it when tested (December 2026), and Safari hasn't been tested. A page can't remove it, so the
warning says so.

## Isolating code that runs in the app

**This has to be done before sync is offered to anyone.** Encryption doesn't help if other code on the
app's address can read the sync code from IndexedDB. Java is the main risk, because it loads CheerpJ from
Leaning Technologies' servers. Its free license doesn't allow hosting a copy ourselves.

- **Java runs on a separate address (built)**, in a hidden frame that exchanges messages with the app. Browser
  storage is separate for each address, so nothing there can reach history or the code. Both sides
  check where messages come from.
- **The Java frame and worker have their own Content Security Policy (built).** They may connect only to
  their own address and CheerpJ's servers. CheerpJ can still see the Java code being graded.
- **The app has a Content Security Policy (built)** that allows scripts and connections only from its own
  address, plus the Java frame.
- **The other language workers can't contact anything (built)**, including the app's own address. Otherwise
  code pasted from someone else could read local history and upload it to that person's vault.
  Loading a script and starting another worker are blocked too, because each sends a request. This was
  tested in Chrome, Firefox and Safari by trying each way out from Python and JavaScript.

**Moving Java was tested** (December 2026) with the 74 grading cases in Chrome, Firefox and Safari, first
in a prototype and then with the app's own code:

- The frame changed no outcomes. All 74 cases pass in Chrome. Firefox and Safari each miss one, and the same
  one without the frame.
- Speed was about the same in Safari: 2.5 seconds to load and 20 ms for a typical grade, either way.
- From the frame, a test script couldn't read the app's storage or page, call its API or contact another
  site. Run where the Java worker is today, the same script could read storage and the API, and send
  data elsewhere.
- Stopping endless code still works: removing the frame stops Java, and a new frame starts it again.
- A different port and a different host both work, so a subdomain or a second Vercel project should too.
- **A sandboxed frame on the app's own address doesn't work.** It would have avoided a second address, but
  the browser gives it no storage, and CheerpJ never finishes loading.

The live site was then tested in Chrome and Firefox, with the same results. See
[architecture.md](architecture.md#java) for how it's set up.

## API

JSON over HTTPS, under `/api/v1`. `Authorization: Bearer <accessToken>` says which vault
a request is for. There are no cookies, so another site can't act as the learner,
and no CORS headers. The API answers only at the app's own address, not at the one that runs Java, which
the same deployment serves.

`accessToken` is 32 bytes, and it, the hidden ids, nonces and data are all sent as base64url without padding.

| Request                                  | Does                                                             |
| ---------------------------------------- | ---------------------------------------------------------------- |
| `POST /api/v1/vault`                     | Creates the vault for the token in the header. Safe to repeat    |
| `GET /api/v1/vault`                      | Checks a code when a browser joins                               |
| `DELETE /api/v1/vault`                   | Erases every item and marks the vault as deleted. Safe to repeat |
| `POST /api/v1/items`                     | Adds up to 500 items                                             |
| `GET /api/v1/items?after=1234&limit=500` | Returns items in the order the server received them              |

Creating and checking a vault return `{ "vaultId": "…", "itemCount": 0 }`.

**Sending items**

```json
{ "items": [{ "v": 1, "id": "<hidden id>", "nonce": "<base64url>", "data": "<base64url>" }] }
```

```json
{ "stored": ["<hidden id>"], "rejected": [{ "id": "<hidden id>", "reason": "too_large" }] }
```

- `stored` includes items the server already had, so sending a batch twice is safe. The first copy is
  kept.
- One bad item doesn't fail the batch. The browser keeps a rejected attempt but stops sending it. The
  reason is `too_large` or `invalid`.

**Receiving items**

```json
{ "vaultId": "…", "items": [], "next": 1234, "more": false }
```

`next` is the cursor for the next call, and the browser repeats while `more` is true. The cursor is a
number the server assigns, not a date. An attempt made offline on Monday and sent on Friday would be
missed by a browser that asked for "everything since Thursday".

**Batches stay under 4 MB both ways**, because Vercel limits requests and responses to 4.5 MB. The server
ends a page early if it has to.

### Errors

`{ "error": { "code": "…", "message": "…" } }` with one of these:

| Status   | Meaning                            | What the browser does                                                                                        |
| -------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| 400, 401 | A malformed request or token       | Nothing useful: it's a bug in the app                                                                        |
| 403      | Not the app's address              | The same                                                                                                     |
| 404      | No such vault                      | When joining: _"No synced history for this code"_. Otherwise it asks whether to upload again or stop syncing |
| 410      | Deleted, or replaced by a new code | Stops syncing, keeps local history and says why                                                              |
| 413, 507 | Batch too large, or vault full     | Says the vault is full, and keeps receiving. Batches are made small enough never to get a 413                |
| 429, 5xx | Too busy, or something broke       | Keeps its queue and tries again later, waiting longer each time                                              |

The `code` tells apart replies with the same status: a missing vault is `no_vault`, and a path that doesn't
exist is `not_found`. A reply that isn't JSON counts as a server error.

**Only the learner can create a vault.** Sending items never does. Otherwise a browser that had been
offline could bring back history that was deleted elsewhere.

## Storage

### Server

```sql
CREATE TABLE vaults (
  id              TEXT PRIMARY KEY,      -- random
  token_hash      BLOB NOT NULL UNIQUE,
  item_count      INTEGER NOT NULL DEFAULT 0,
  bytes           INTEGER NOT NULL DEFAULT 0,
  deleted         INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE items (
  seq      INTEGER PRIMARY KEY AUTOINCREMENT,  -- the cursor
  vault_id TEXT NOT NULL REFERENCES vaults (id),
  item_id  BLOB NOT NULL,
  v        INTEGER NOT NULL,                   -- the envelope version
  nonce    BLOB NOT NULL,
  data     BLOB NOT NULL,
  UNIQUE (vault_id, item_id)
);
CREATE INDEX items_by_vault ON items (vault_id, seq);
-- and a trigger that keeps item_count and bytes right as items are added
```

- **Deleting a vault** removes its items and sets `deleted`. The row stays, so other browsers learn that it
  was deleted. It holds nothing but a random id, a hash and zeroed counts.
- **Queries go behind a small interface**, so the database can be replaced. PostgreSQL would need more care
  with the cursor, since simultaneous writes can finish out of order. SQLite does one write at a time.
- **If the database is lost, we start an empty one** instead of restoring a backup, which could bring back
  deleted history. Browsers get a 404 and offer to upload their copy again.
- **Turso's free plan keeps one day of restore points**, so deleted data can last that long. The privacy
  notice has to say so.

### Browser

IndexedDB goes from version 1 to 2, with two new stores:

| Store      | Holds                                                                  |
| ---------- | ---------------------------------------------------------------------- |
| `attempts` | unchanged                                                              |
| `outbox`   | ids of attempts the server hasn't confirmed. Empty if sync is off      |
| `sync`     | the code, `vaultId`, cursor and any rejected ids. Empty if sync is off |

- An attempt and its outbox entry are written in one transaction, so neither can exist alone.
- The cursor is saved in the same transaction as the attempts it covers.
- **Joining puts every local attempt in the outbox**, then pulls first, which takes out the ones the server
  has. An interruption at any point loses nothing.
- **If `vaultId` changes**, the vault was made again, so the browser joins it from the start.
- Imported attempts go in the outbox. Import and pull both skip ids the browser already has.
- With several tabs open, a Web Lock lets only one sync at a time. A tab still running the old version
  has to close before the database can be upgraded, and the app says so.

Theme and session length stay in each browser.

## Attempt format

The encrypted part is today's `Attempt` ([attempt.ts](../src/core/model/attempt.ts)) with two differences:

- **`v` is added**, the attempt's format version. A missing `v` means 1, so existing history and export
  files stay valid. It is separate from the envelope's `v`, which covers the encryption.
- **`learnerId` is left out.** The browser fills in its own when it pulls, as import does now.

Since old and new versions of the app will meet:

1. Adding an optional field doesn't change `v`. Removing a field or changing its meaning does.
2. Stored attempts are never rewritten. One function in `core/model` upgrades old versions when they are read.
3. A browser that pulls a version it doesn't know keeps the attempt, leaves it out of the replay, and
   says that the app needs updating.

The server can't check attempts, so the browser does: it validates each one with a zod schema
(`core/model/attemptFormat.ts`) after decrypting it, and skips any that fail. Import uses the same schema.

## When the browser syncs

| When                           | What happens                                                                        |
| ------------------------------ | ----------------------------------------------------------------------------------- |
| The app opens or regains focus | Push, then pull. Screens show local history at once and refresh if anything came in |
| Before a session starts        | Pull, waiting 1 second at most                                                      |
| After each attempt             | Push in the background                                                              |
| During a session               | No refresh from pulled attempts, so the state being practiced doesn't shift         |
| After a session                | Push, pull, refresh                                                                 |

Replay sorts by `startedAt`, then `id`, as the store does now, so every browser with the same attempts
and app version gets the same result. Practicing in two browsers at once is safe, though both may
offer the same review.

## Changing the code

1. Pull, so this browser has everything.
2. Make a new code, have the learner save it, and create its vault.
3. Upload the whole history, encrypted with the new keys.
4. Delete the old vault.

The old vault goes last, so an interruption loses nothing, and the browser picks up where it stopped.
Other browsers get a 410 and ask for the new code. Attempts they hadn't sent are uploaded when they join.

## Limits against abuse

Anyone can create a vault, so there have to be limits. These are starting points. **Only the first two are
built**, since there is one user so far. The rest are needed [before inviting others](#before-inviting-others).

| Limit                         | Value                                                                            |
| ----------------------------- | -------------------------------------------------------------------------------- |
| One item                      | 64 KB                                                                            |
| One vault                     | 50 MB, tens of thousands of attempts                                             |
| New vaults, everyone together | 200 a day                                                                        |
| Whole database                | No new vaults above 4 GB. Turso's free plan includes 5 GB                        |
| Requests from one IP address  | Vercel's firewall. Hobby allows one rate-limit rule, so it covers all of `/api/` |

Someone determined could still use up the space and block new vaults, but couldn't read or remove
existing ones. The app and local history would keep working.

## Privacy notice

The app's [Privacy page](privacy.md) describes the app without sync, and has to change when sync ships.
Needed before launch, in plain language: what is stored and where, that Vercel and Turso process it,
what the server can see, how long it is kept, how to delete it, and how to contact us.

Encrypted history can still count as personal data under laws such as GDPR. Turso's free plan has no data
processing agreement, and its $5.99 a month plan does. Check whether we need one before launch.

Two rules for the code: never log request bodies or the `Authorization` header, and don't send sync
errors to an outside service.

## Where the code goes

- `api/` (built): the Vercel functions, one file per path. They only call `server/hosted.ts`, which connects
  the API to Turso.
- `server/` (built): request handling, limits and the SQL store. It imports nothing from `src/`. The SQL store uses
  `@libsql/client`, which opens both a local file and Turso.
- `src/core/ports/sync.ts` (built): a small interface for turning sync on and off, its status, and "sync now".
- `src/adapters/sync/` (built): the code, encryption, API client and syncing.
- `src/adapters/storage/` (built): the new IndexedDB stores.
- `composition-root.ts` (built): wires them together, and decides when to sync.

`vercel.json` leaves `/api/` out of its rewrite. Otherwise an unknown API path answers with
`index.html` and a 200.

## Development and deployment

- **`npm run dev` stays on port 5199 and needs no cloud account.** A small Vite plugin, like the one that
  serves Pyodide, runs the same `server/` code against `.data/sync.db`, which git ignores. The API is at
  `localhost` only, since `127.0.0.1` is Java's address.
- **Two separate databases:** the local file, and production. Preview deployments have no sync: without the
  settings below the API answers 503.
- **Vercel functions and the Turso database go in the same region**, since each request makes several queries.
  Both are in Oregon: `pdx1` in `vercel.json`, and `aws-us-west-2` at Turso.
- **The hosted API needs three settings, in Vercel's Production environment only:** `VITE_APP_ORIGIN`, which the
  build already uses, `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`. The tables are created by the first request.
- **Existing history moves by export and import.** IndexedDB belongs to an exact address, so history at
  `http://localhost:5199` isn't visible on the hosted site. For the same reason, choose the permanent
  address before inviting anyone. Until then it's `syntax-drills.vercel.app`, with Java at
  `syntax-drills-java.vercel.app`. A browser moves by entering its sync code at the new address.

**Tests that matter most:**

- fixed examples for the code, key derivation and encryption, so a change can't silently lock people out
- two simulated browsers that go offline, send twice, and end up with the same history
- a browser that was offline during a deletion doesn't bring the history back
- nothing readable in what is sent: no attempt ids, dates, skill names or code
- with sync off, the app makes no `/api/` requests

## Build order

1. Isolate the code runners. **Done**, and tested on the live site.
2. The server, running locally: vaults, items, deletion and size limits. **Done.**
3. Encryption, the new IndexedDB stores and syncing. **Done.**
4. The screens: turn on, join, status, stop and delete. **Done.**
5. Deploy with the menu entry hidden, and use it for real across a few browsers.
6. Everything in the next list, then show sync to everyone.

### Before inviting others

Left out for now, because there is one user:

- the daily limit on new vaults, the limit on the whole database and the firewall rule
- deleting vaults that aren't used, which needs a `last_used_month` column ('2026-12', no finer)
- changing the code
- offering sync in the hosted app's menu (`OFFERED` in `SyncMenuItem.tsx`), and mentioning it once after a
  few sessions, but never on a first visit
- the privacy notice, linked from the Sync page, and whether we need a data processing agreement

The app can be public without sync at any point. When sync ships, update [privacy.md](privacy.md), "Everything stays
in your browser" in [how-it-works.md](how-it-works.md), and the hosting and login rows in
[architecture.md](architecture.md).

## Later

- **Running your own server**, for learners who want sync without trusting ours. The API could stay the same.
  The [local server design](sync-design-local.md) covers installing one.
- **Passkeys** could replace the code on devices that support deriving keys from them. They would help most
  between two computers, if sending a link turns out to be clumsy. A passkey belongs to one web address, so
  choose the permanent one first.
- **A QR code** of the join link. It would mainly help phones, and few people write code on one.
- **Opening the app offline** needs a service worker. Today the hosted app needs a connection to load.
- **Custom content** runs code on the app's address, so it needs the same isolation as Java.

## Decisions to confirm

1. **Unused vaults are deleted after 2 years.** Without this, a vault whose code was lost would be kept
   forever. The whole row goes, so a browser that comes back gets a 404 and can upload its copy again.
2. **The permanent addresses**, one for the app and one for running Java. The free `vercel.app` ones are used
   until others are invited.
