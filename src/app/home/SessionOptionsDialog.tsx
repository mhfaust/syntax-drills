import { useEffect, useRef, useState } from 'react';
import { readSessionMinutes, saveSessionMinutes } from '@/app/home/sessionLengthChoice';
import styles from '@/app/home/sessionOptionsDialog.module.css';
import { SESSION_MINUTES, type SessionMinutes } from '@/core/engine/sessionLength';

type Props = {
  onStart(minutes: SessionMinutes): void;
  onClose(): void;
};

/**
 * The options for a practice session, set to the ones last used. They're saved on Start, so
 * closing the dialog changes nothing.
 */
export function SessionOptionsDialog({ onStart, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const startButton = useRef<HTMLButtonElement>(null);
  const [minutes, setMinutes] = useState(readSessionMinutes);

  /* No cleanup: closing here would fire `close` when StrictMode reruns the effect. */
  useEffect(() => {
    if (!dialog.current?.open) {
      dialog.current?.showModal();
      /* Not the first option, so Enter starts with the last-used options. */
      startButton.current?.focus();
    }
  }, []);

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="session-options-title"
      onClose={onClose}
      onMouseDown={(event) => {
        /* The form fills the dialog, so a press on the dialog itself is on the backdrop. */
        if (event.target === event.currentTarget) {
          event.preventDefault();
          event.currentTarget.close();
        }
      }}
    >
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          saveSessionMinutes(minutes);
          onStart(minutes);
        }}
      >
        <h2 id="session-options-title">Practice session</h2>
        <fieldset className={styles.option}>
          <legend>Session length</legend>
          <div className={styles.choices}>
            {SESSION_MINUTES.map((m) => (
              <label key={m}>
                <input
                  type="radio"
                  name="minutes"
                  checked={minutes === m}
                  onChange={() => setMinutes(m)}
                />
                {m} min
              </label>
            ))}
          </div>
        </fieldset>
        <div className={styles.actions}>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
          >
            Cancel <kbd>Esc</kbd>
          </button>
          <button
            ref={startButton}
            type="submit"
            className="primary"
          >
            Start <kbd>↵</kbd>
          </button>
        </div>
      </form>
    </dialog>
  );
}
