# Sync design

**Status: proposed, nothing built yet.**

A small server that lets every browser on one computer share the same practice history. The same
server should later run on a company network or a public host, so the choices that would be hard to
change then are made here.

**In scope:** one learner, no accounts, reachable only from the computer it runs on.
**Not in scope:** sign-in, hosting, an IDE extension, custom content. See [Later](#later).

## Overview

```text
browser A: IndexedDB + outbox ──push──▶ ┌─────────────────────┐
                              ◀──pull── │ server              │
                                        │  the built app      │
browser B: IndexedDB + outbox ──push──▶ │  /api/v1            │
                              ◀──pull── │  history.db (SQLite)│
                                        └─────────────────────┘
```

- **Each browser keeps a full copy.** Practice reads and writes IndexedDB, as it does today, and never
  waits for the server to save an attempt.
- **Attempts never change.** They are only added, each with a unique id, so merging two histories is
  a union and there are no conflicts to resolve.
- **The server doesn't interpret attempts.** Skill state, schedules and mastery are still worked out
  in the browser by replaying the log.

## Endpoints

JSON over HTTP, under `/api/v1`. Every other path serves the built app, with `index.html` for unknown
ones.

### `GET /api/v1/info`

```json
{ "server": "syntax-drills", "datasetId": "01KD…" }
```

The browser calls this first. Any other answer means there is no sync server, and the app works as
it does today. It has to check the body, not just the status: a static host may answer with
`index.html` and a 200.

`datasetId` is created with the database. If it changes, the database was replaced, so the browser
pulls from the start and queues its whole history to be sent again.

### `POST /api/v1/attempts`

Send up to 500 attempts, 5 MB at most.

```json
{ "attempts": [{ "v": 1, "id": "01KD…", "languageId": "python", "…": "…" }] }
```

```json
{ "stored": ["01KD…"], "rejected": [{ "id": "01KC…", "reason": "startedAt is not a date" }] }
```

- `stored` includes attempts the server already had. Sending a batch twice is safe, so the browser
  retries whenever it's unsure.
- If an id already exists, the first copy is kept.
- One bad attempt doesn't fail the batch. The browser keeps a rejected attempt but stops sending it.

### `GET /api/v1/attempts?after=1234&limit=500`

```json
{ "datasetId": "01KD…", "attempts": [], "next": 1234, "more": false }
```

Returns attempts in the order the server received them. `next` is the cursor for the next call, and
the browser repeats while `more` is true.

The cursor is a number the server assigns, not a date or an attempt id. An attempt made offline on
Monday and sent on Friday has an old date, so a browser that asked for "everything since Thursday"
would never see it.

### Errors

`{ "error": { "code": "too_large", "message": "…" } }` with a 4xx or 5xx status. After a network error or
a 5xx, the browser keeps its queue and tries again later.

## Storage

### Server

One SQLite file, `~/.syntax-drills/history.db` by default.

```sql
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);  -- schema version, datasetId

CREATE TABLE attempts (
  seq         INTEGER PRIMARY KEY AUTOINCREMENT,  -- the cursor
  learner_id  TEXT NOT NULL,                      -- 'local' until there are accounts
  id          TEXT NOT NULL,
  received_at TEXT NOT NULL,
  body        TEXT NOT NULL,                      -- the attempt, as sent
  UNIQUE (learner_id, id)
);
CREATE INDEX attempts_by_learner ON attempts (learner_id, seq);
```

- **The attempt is stored as JSON**, because the server never queries inside it. New fields then need no
  database migration.
- **Ids are unique per learner**, so one learner's ids can never block another's.
- **SQLite comes from Node** (`node:sqlite`), so there is nothing native to install. Queries go behind a
  small interface, so a public host could use PostgreSQL. There the cursor needs more care, since
  simultaneous writes can finish out of order.

### Browser

IndexedDB goes from version 1 to 2, with two new stores:

| Store      | Holds                                                 |
| ---------- | ----------------------------------------------------- |
| `attempts` | unchanged                                             |
| `outbox`   | ids of attempts the server hasn't confirmed           |
| `sync`     | the last `datasetId` and cursor, and any rejected ids |

- An attempt and its outbox entry are written in one transaction, so neither can exist alone.
- The upgrade puts every existing attempt in the outbox. That is how current history gets uploaded.
- Imported attempts go in the outbox. Pulled ones don't.
- The cursor is saved in the same transaction as the attempts it covers.

Theme and session length stay in each browser.

## Attempt format

The format is today's `Attempt` ([attempt.ts](../src/core/model/attempt.ts)) with two differences:

- **`v` is added**, the format version. A missing `v` means 1, so existing history and export files stay
  valid.
- **`learnerId` isn't sent.** The server decides whose attempts they are, and the browser fills in its own
  learner when it pulls, as import does now. `'local'` history then needs no conversion when accounts
  arrive.

Rules for changing it, since old and new versions will meet once other people run servers:

1. Adding an optional field doesn't change `v`. Removing a field or changing its meaning does.
2. Stored attempts are never rewritten. One function in `core/model` upgrades old versions when they are read.
3. The server checks only `v`, `id`, `languageId` and `startedAt`, and keeps fields it doesn't know. An older
   server can then store attempts from a newer app.
4. A browser that pulls a `v` it doesn't know keeps the attempt, leaves it out of the replay, and says
   that the app needs updating.

The browser checks the whole attempt with a zod schema before using it. Import should use the same
schema: today it checks only the file's `format` and that `attempts` is a list.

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

The History menu shows the state: synced, waiting to send, or no server.

## Where the code goes

- `server/`: the HTTP server and SQLite store. It may import only `core/model`.
- `adapters/storage/`: a store that wraps `IndexedDbAttemptStore` and does the syncing.
- `core/ports/`: a small interface for sync status and "pull now", so `app/` doesn't import the adapter.
- `composition-root.ts`: wires them together.

## Running it locally

- **The server takes port 5199**, and the dev server moves to 5200. IndexedDB belongs to an exact
  address, so history already at `http://localhost:5199` is only visible there. It also keeps test
  attempts from development out of real history.
- **`127.0.0.1:5199` redirects to `localhost:5199`**, since browsers treat them as different sites.
- **Other websites are kept out.** The server listens only on the local machine, refuses requests whose
  `Host` or `Origin` isn't its own, accepts only JSON, and sends no CORS headers. Without this, any page
  open in the browser could try to add attempts.
- **Backup:** every synced browser has a full copy, and Export history still works.

## Installing it

One command, `npx syntax-drills install`, sets the server up to start whenever the learner logs in. It
needs Node, but no admin rights. It:

1. checks port 5199, and stops with an explanation if another program is using it. Picking another
   port instead would hide history saved at the old address. An earlier install is replaced.
2. copies the app to `~/.syntax-drills/app`, since the folder `npx` runs from is temporary.
3. registers the server with the system, starts it and opens the browser.

| System  | Registered as                       | Restarted after a crash |
| ------- | ----------------------------------- | ----------------------- |
| macOS   | a LaunchAgent                       | yes                     |
| Linux   | a systemd user service              | yes                     |
| Windows | a Task Scheduler task, run at login | needs extra setup       |

The other commands:

- **`start`** runs the server in the terminal, without installing anything.
- **`status`** says whether it's running, its address, and where the history file and log are.
- **`update`** replaces the app with the latest version and restarts it.
- **`uninstall`** stops the server and removes the startup entry and the app. It keeps `history.db` unless
  asked to delete it.

**Node can move.** The startup entry needs the full path to Node, and version managers such as nvm change
it when Node is upgraded. `install` records the path. If it stops working, `status` says so, and running
`install` again fixes it. Running `install` twice is always safe.

**Not chosen for now:** a downloadable desktop app, which wouldn't need Node but has to be built, signed
and updated for each system; and Docker, which suits a company server but on a laptop has to be running
first.

## Build order

1. The sync server, run with `start`.
2. `install` and the other commands on macOS, run from a copy of the repo.
3. Linux and Windows, each tested on a real machine.
4. The npm package. `package.json` is marked private today, and the name may be taken.

## Later

- **Accounts** set `learner_id` from the sign-in instead of `'local'`. The endpoints stay the same.
- **Deleting history** needs a signal of its own. A browser that still has the attempts would otherwise
  upload them again.
- **Custom content** needs ids that can't clash between packs. It also runs code on the app's own
  address, where that code could call this API, so it needs a security review first.

## Decision to confirm

**Port 5199 goes to the server** and development moves to 5200. The alternative is a new port for the
server, with one export and import per browser.
