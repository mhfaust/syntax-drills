import { useState } from 'react';
import styles from '@/app/sync/sync.module.css';
import { SyncCode } from '@/app/sync/SyncCode';
import { useAction } from '@/app/sync/useAction';
import { useSync } from '@/app/sync/useSync';

/** Shows a new code. Nothing is sent until the learner has saved it and turns sync on. */
export function TurnOnSync({ onCancel }: { onCancel(): void }) {
  const { sync } = useSync();
  /* Kept if turning on fails, since the learner has saved this one. */
  const [code] = useState(() => sync.newCode());
  const [saved, setSaved] = useState(false);
  const { busy, error, run } = useAction();

  return (
    <form
      className={styles.card}
      onSubmit={(event) => {
        event.preventDefault();
        void run(() => sync.turnOn(code));
      }}
    >
      <h2>Save your sync code</h2>
      <p>
        Your history is encrypted in this browser before it's sent, so our server can't read it. If
        you lose this code, we can't recover it.
      </p>
      <SyncCode code={code} />
      {/* Password managers offer to save what is in a form like this. */}
      <div
        className="visually-hidden"
        aria-hidden="true"
      >
        <input
          type="text"
          name="username"
          autoComplete="username"
          value="Sync code"
          tabIndex={-1}
          readOnly
        />
        <input
          type="password"
          name="password"
          autoComplete="new-password"
          value={code}
          tabIndex={-1}
          readOnly
        />
      </div>
      <p>Anyone with the code can read and delete your synced history, so don't share it.</p>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={saved}
          onChange={(event) => setSaved(event.target.checked)}
        />
        I've saved my code
      </label>
      {error && (
        <p
          className={styles.error}
          role="alert"
        >
          {error}
        </p>
      )}
      <div className={styles.buttons}>
        <button
          type="submit"
          className="primary"
          disabled={!saved || busy}
        >
          {busy ? 'Turning on…' : 'Turn on sync'}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
