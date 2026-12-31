import { useEffect, useState } from 'react';
import { useRouteContext } from '@tanstack/react-router';
import styles from '@/app/sync/sync.module.css';
import { exercises } from '@/app/sync/syncText';
import { useAction } from '@/app/sync/useAction';
import { useSync } from '@/app/sync/useSync';

type Props = {
  /** What a join link had in place of a code, if one was opened. It's looked up right away. */
  linked?: string;
  onCancel(): void;
};

type Found = { code: string; here: number; synced: number };

/**
 * Joins a synced history. It always asks before combining, because someone could have given the
 * learner a code of their own, to read what the learner's browser would then upload.
 */
export function JoinSync({ linked, onCancel }: Props) {
  const { attempts, learner } = useRouteContext({ from: '__root__' }).services;
  const { sync } = useSync();
  const [text, setText] = useState(() => (linked && sync.readCode(linked)) || '');
  const [shown, setShown] = useState(false);
  const [found, setFound] = useState<Found | null>(null);
  const { busy, error, setError, run } = useAction();

  function look() {
    const code = sync.readCode(text);
    if (!code) {
      setError('That code has a typo. It has 24 letters and numbers.');
      return;
    }
    void run(async () => {
      const [{ itemCount }, log] = await Promise.all([
        sync.lookUp(code),
        attempts.listAll(learner.id),
      ]);
      setFound({ code, here: log.length, synced: itemCount });
    });
  }

  useEffect(() => {
    if (linked === undefined) {
      return;
    }
    if (sync.readCode(linked)) {
      look();
    } else {
      setError('This link is damaged. Copy it again, or enter the code instead.');
    }
    /* Only when it opens: after that, the learner decides. */
  }, []);

  const problem = error && (
    <p
      className={styles.error}
      role="alert"
    >
      {error}
    </p>
  );
  const cancel = (
    <button
      type="button"
      disabled={busy}
      onClick={onCancel}
    >
      Cancel
    </button>
  );

  if (found) {
    return (
      <section className={styles.card}>
        <h2>{found.here > 0 ? 'Combine the two histories?' : 'Use this synced history?'}</h2>
        <p>
          The synced history has {exercises(found.synced)}
          {found.here > 0 ?
            `, and this browser has ${exercises(found.here)}. Both will have all of them. This can't be undone.`
          : '. They will be added to this browser.'}
        </p>
        <p>
          <strong>Only continue if this is your own code.</strong> Whoever has it can read what you
          practice.{linked !== undefined && ' If someone else sent you this link, cancel.'}
        </p>
        {problem}
        <div className={styles.buttons}>
          <button
            className="primary"
            autoFocus
            disabled={busy}
            onClick={() => void run(() => sync.join(found.code))}
          >
            {busy ?
              'Joining…'
            : found.here > 0 ?
              'Combine and sync'
            : 'Start syncing'}
          </button>
          {cancel}
        </div>
      </section>
    );
  }

  return (
    <form
      className={styles.card}
      onSubmit={(event) => {
        event.preventDefault();
        look();
      }}
    >
      <h2>Enter your sync code</h2>
      <p>In a browser that already syncs, it's on the Sync page, under Show my sync code.</p>
      <div className={styles.field}>
        <label htmlFor="sync-code">Sync code</label>
        <div className={styles.inputRow}>
          <input
            id="sync-code"
            /* A password field, so password managers can fill it in. */
            type={shown ? 'text' : 'password'}
            autoComplete="current-password"
            autoCapitalize="characters"
            spellCheck={false}
            autoFocus
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setError(null);
            }}
          />
          <button
            type="button"
            aria-pressed={shown}
            onClick={() => setShown(!shown)}
          >
            {shown ? 'Hide' : 'Show'}
          </button>
        </div>
      </div>
      {problem}
      <div className={styles.buttons}>
        <button
          type="submit"
          className="primary"
          disabled={busy || text.trim() === ''}
        >
          {busy ? 'Checking…' : 'Continue'}
        </button>
        {cancel}
      </div>
    </form>
  );
}
